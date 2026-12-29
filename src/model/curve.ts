import { clamp, type Parametric, type Point, type Settings } from './settings';

export const STRAIGHT: Point[] = [[0, 0], [255, 255]];

/** A smooth curve through the points that never overshoots between them (Fritsch-Carlson). */
function curveValues(points: Point[]): Float64Array {
  const out = new Float64Array(256);
  const pts = [...points].sort((a, b) => a[0] - b[0]).filter((p, i, all) => !i || p[0] > all[i - 1][0]);
  if (!pts.length) return out.map((_, i) => i);
  const n = pts.length;
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
  const tangent = pts.map((_, i) => {
    if (n === 1) return 0;
    if (!i) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  for (let x = 0, i = 0; x < 256; x++) {
    if (x <= pts[0][0]) { out[x] = pts[0][1]; continue; }
    if (x >= pts[n - 1][0]) { out[x] = pts[n - 1][1]; continue; }
    while (x > pts[i + 1][0]) i++;
    const w = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / w, t2 = t * t, t3 = t2 * t;
    out[x] = (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * tangent[i] * w
      + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * tangent[i + 1] * w;
  }
  return out;
}

const toBytes = (v: Float64Array) => Uint8Array.from(v, (y) => Math.round(clamp(y, 0, 255)));
export const curveLut = (points: Point[]): Uint8Array => toBytes(curveValues(points));

/** Moves a curve toward the straight line. Strength 1 is the curve itself, 0 is no change. */
export function fadeCurve(points: Point[], strength: number): Point[] {
  if (strength >= 1) return points;
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  if (!pts.length) return STRAIGHT;
  const first = pts[0], last = pts[pts.length - 1];
  if (first[0] > 0) pts.unshift([0, first[1]]);
  if (last[0] < 255) pts.push([255, last[1]]);
  return pts.map(([x, y]) => [x, x + (y - x) * strength]);
}

function parametricOffset(x: number, p: Parametric): number {
  const v = (x / 255) * 100, stops = [0, p.split1, p.split2, p.split3, 100];
  let sum = 0;
  [p.shadows, p.darks, p.lights, p.highlights].forEach((amount, i) => {
    if (!amount) return;
    const from = stops[i], to = stops[i + 1], mid = (from + to) / 2, half = Math.max(8, (to - from) * 0.95);
    const d = Math.abs(v - mid) / half;
    if (d < 1) sum += (amount / 100) * (1 - d * d) ** 2 * half * 0.5;
  });
  // the very ends stay put, as they do in Lightroom
  return sum * 2.55 * Math.min(1, v / 8, (100 - v) / 8);
}

/** One 256-pixel RGBA row: parametric curve, then the overall curve, then each channel. */
export function toneLut(s: Pick<Settings, 'curves' | 'parametric'>): Uint8Array {
  const all = curveValues(s.curves.all), channels = [s.curves.r, s.curves.g, s.curves.b].map(curveValues);
  const at = (table: Float64Array, x: number) => {
    const c = clamp(x, 0, 255), i = Math.min(254, Math.floor(c));
    return table[i] + (table[i + 1] - table[i]) * (c - i);
  };
  const out = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) {
    const v = at(all, i + parametricOffset(i, s.parametric));
    channels.forEach((table, k) => { out[i * 4 + k] = Math.round(clamp(at(table, v), 0, 255)); });
    out[i * 4 + 3] = 255;
  }
  return out;
}

// Two controls Lightroom doesn't have. The shader uses the same numbers, and export folds them into the curve.
export const BRIGHTNESS_POWER = 0.85;
export const FADE = { scale: 0.76, lift: 0.145 };

/** The overall curve with brightness and fade folded in, for apps that only know curves. */
export function foldIntoCurve(points: Point[], brightness: number, fade: number): Point[] {
  if (!brightness && !fade) return points;
  const lut = curveLut(points), power = 2 ** ((-brightness / 100) * BRIGHTNESS_POWER), f = fade / 100;
  return [0, 32, 64, 96, 128, 160, 192, 224, 255].map((x) => {
    const y = lut[Math.round(255 * (x / 255) ** power)] / 255;
    return [x, Math.round(255 * clamp(y + (y * FADE.scale + FADE.lift - y) * f, 0, 1))];
  });
}
