// Turns what the two models saw into one clean cut-out. Plain arithmetic on masks from 0 to 1, so it can be tested without a browser.
export type Mask = Float32Array<ArrayBuffer>;
export interface Shape {
  /** The subject's edges, as fractions of the photo. */
  box: [left: number, top: number, right: number, bottom: number];
  /** Sides of the photo that cut through the subject. */
  touches: { left: boolean; top: boolean; right: boolean; bottom: boolean };
}
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Resizes a mask, blending between its points. */
export function resize(m: ArrayLike<number>, w: number, h: number, W: number, H: number): Mask {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5)), y0 = Math.floor(v), y1 = Math.min(h - 1, y0 + 1), fy = v - y0;
    for (let x = 0; x < W; x++) {
      const u = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5)), x0 = Math.floor(u), x1 = Math.min(w - 1, x0 + 1), fx = u - x0;
      out[y * W + x] = (m[y0 * w + x0] * (1 - fx) + m[y0 * w + x1] * fx) * (1 - fy) + (m[y1 * w + x0] * (1 - fx) + m[y1 * w + x1] * fx) * fy;
    }
  }
  return out;
}
/** The average of the square around each point. */
export function blur(m: Mask, w: number, h: number, r: number): Mask {
  const pass = (from: Mask, n: number, step: number, lines: number, next: number) => {
    const to = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) {
      let s = 0, c = 0; const o = l * next; for (let i = 0; i < Math.min(r, n); i++) { s += from[o + i * step]; c++; }
      for (let i = 0; i < n; i++) { if (i + r < n) { s += from[o + (i + r) * step]; c++; } if (i - r > 0) { s -= from[o + (i - r - 1) * step]; c--; } to[o + i * step] = s / c; }
    }
    return to;
  };
  return pass(pass(m, w, 1, h, w), h, w, w, 1);
}
/** The mask grown by about `r` points, with a soft edge. */
export const grow = (m: Mask, w: number, h: number, r: number): Mask => blur(blur(m, w, h, r), w, h, Math.max(1, r >> 1)).map((v) => clamp(v * 8 - 0.4));

/** One model knows things and the other knows people. The people model also sees people in rooftops and tables, so it is believed only where both agree. */
export function combine(thing: Mask, person: Mask): Mask {
  let strong = 0, both = 0; for (let i = 0; i < thing.length; i++) if (thing[i] > 0.5) { strong++; if (person[i] > 0.5) both++; }
  return strong && both / strong > 0.7 ? thing.map((v, i) => Math.max(v, person[i])) : thing;
}
/** Moves the mask's soft edge onto the nearest edge in the photo (a guided filter), then firms it up. */
export function refine(light: Mask, m: Mask, w: number, h: number, r = Math.max(2, Math.round(Math.max(w, h) / 75)), e = 1e-3): Mask {
  const mul = (a: Mask, b: Mask) => a.map((v, i) => v * b[i]), L = blur(light, w, h, r), M = blur(m, w, h, r), LM = blur(mul(light, m), w, h, r), LL = blur(mul(light, light), w, h, r);
  const a = LM.map((v, i) => (v - L[i] * M[i]) / (LL[i] - L[i] ** 2 + e)), b = M.map((v, i) => v - a[i] * L[i]), A = blur(a, w, h, r), B = blur(b, w, h, r);
  return A.map((v, i) => { const t = clamp((v * light[i] + B[i] - 0.25) / 0.5); return t * t * (3 - 2 * t); });
}
/** Removes specks: every separate piece smaller than a tenth of the largest. */
export function tidy(m: Mask, w: number): Mask {
  const piece = new Int32Array(m.length), sizes = [0], stack: number[] = [];
  for (let i = 0; i < m.length; i++) {
    if (piece[i] || m[i] < 0.1) continue; const id = sizes.length; let n = 0; piece[i] = id; stack.push(i);
    while (stack.length) { const p = stack.pop()!, x = p % w; n++; for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < m.length && !piece[q] && m[q] >= 0.1) { piece[q] = id; stack.push(q); } }
    sizes.push(n);
  }
  const least = Math.max(...sizes) / 10; return m.map((v, i) => (sizes[piece[i]] >= least ? v : 0));
}
/** Where the subject is, or null when there is no clear one: too small, everything, or mostly unsure. */
export function judge(m: Mask, w: number, h: number): Shape | null {
  let some = 0, sure = 0; const cols = new Float32Array(w), rows = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = m[y * w + x]; if (v > 0.1) some++; if (v > 0.8) { sure++; cols[x]++; rows[y]++; } }
  const n = w * h; if (sure / n < 0.025 || some / n > 0.93 || sure / some < 0.7) return null;
  const span = (a: Float32Array, least: number): [number, number] => { let from = 0, to = a.length - 1; while (from < to && a[from] < least) from++; while (to > from && a[to] < least) to--; return [from, to + 1]; };
  const [l, r] = span(cols, h * 0.008), [t, b] = span(rows, w * 0.008), nearX = w * 0.012, nearY = h * 0.012;
  return { box: [l / w, t / h, r / w, b / h], touches: { left: l <= nearX, top: t <= nearY, right: r >= w - nearX, bottom: b >= h - nearY } };
}
/** Paints over the hole left by the subject with the colors around it. Changes `rgba`. */
export function fillHole(rgba: Uint8ClampedArray, hole: Mask, w: number, h: number) {
  interface Level { w: number; h: number; c: Float32Array; a: Float32Array }
  const first: Level = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
  for (let i = 0; i < w * h; i++) { const a = (first.a[i] = hole[i] > 0.02 ? 0 : 1); for (let k = 0; k < 3; k++) first.c[i * 3 + k] = rgba[i * 4 + k] * a; }
  const levels = [first];
  for (let l = first; l.w > 1 || l.h > 1;) {
    const s: Level = { w: (l.w + 1) >> 1, h: (l.h + 1) >> 1, c: new Float32Array(((l.w + 1) >> 1) * ((l.h + 1) >> 1) * 3), a: new Float32Array(((l.w + 1) >> 1) * ((l.h + 1) >> 1)) };
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const i = y * l.w + x, j = (y >> 1) * s.w + (x >> 1); s.a[j] += l.a[i]; for (let k = 0; k < 3; k++) s.c[j * 3 + k] += l.c[i * 3 + k]; }
    for (let j = 0; j < s.a.length; j++) if (s.a[j]) { for (let k = 0; k < 3; k++) s.c[j * 3 + k] /= s.a[j]; s.a[j] = 1; }
    levels.push(s); l = s;
  }
  for (let n = levels.length - 2; n >= 0; n--) {
    const l = levels[n], s = levels[n + 1], ch = [0, 1, 2].map((k) => resize(Float32Array.from(s.a, (_, i) => s.c[i * 3 + k]), s.w, s.h, l.w, l.h));
    for (let i = 0; i < l.a.length; i++) if (!l.a[i]) for (let k = 0; k < 3; k++) l.c[i * 3 + k] = ch[k][i];
  }
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) rgba[i * 4 + k] = first.c[i * 3 + k];
}
