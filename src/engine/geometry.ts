import { FULL, type Geometry, type Rect } from '../model/edit';
import { clamp } from '../model/settings';

export type Handle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const MIN = 0.05;

/** Size of the photo after quarter turns. */
export const oriented = (g: Geometry, w: number, h: number): [number, number] => (g.rot % 2 ? [h, w] : [w, h]);
const radians = (deg: number) => (deg * Math.PI) / 180;

/** Whether all four corners of a crop lie on the tilted photo. */
function isInside(r: Rect, angle: number, W: number, H: number): boolean {
  const c = Math.cos(radians(-angle)), s = Math.sin(radians(-angle));
  return [[0, 0], [1, 0], [0, 1], [1, 1]].every(([u, v]) => {
    const x = (r.x + u * r.w - 0.5) * W, y = (r.y + v * r.h - 0.5) * H;
    return Math.abs(x * c - y * s) <= W / 2 + 1e-6 && Math.abs(x * s + y * c) <= H / 2 + 1e-6;
  });
}

/** The crop the user asked for, shrunk around its centre just enough to stay on the photo. */
export function fitRect(g: Geometry, w: number, h: number): Rect {
  const [W, H] = oriented(g, w, h), r = g.rect;
  if (isInside(r, g.angle, W, H)) return r;
  const a = radians(Math.abs(g.angle)), c = Math.cos(a), s = Math.sin(a), sin = Math.sin(radians(-g.angle));
  const rw = r.w * W, rh = r.h * H;
  const place = (cx: number, cy: number) => {
    const px = Math.abs(cx * c - cy * sin), py = Math.abs(cx * sin + cy * c);
    return Math.min(1, (W / 2 - px) / ((rw * c + rh * s) / 2), (H / 2 - py) / ((rw * s + rh * c) / 2));
  };
  let cx = (r.x + r.w / 2 - 0.5) * W, cy = (r.y + r.h / 2 - 0.5) * H, k = place(cx, cy);
  // a centre near a corner can fall off the photo when it tilts: pull it inward until a useful crop fits
  while (k < 0.2 && Math.hypot(cx, cy) > 0.01) { cx *= 0.9; cy *= 0.9; k = place(cx, cy); }
  k = Math.max(0.01, k * (1 - 1e-9));
  return { x: cx / W + 0.5 - (r.w * k) / 2, y: cy / H + 0.5 - (r.h * k) / 2, w: r.w * k, h: r.h * k };
}

export function cropSize(g: Geometry, w: number, h: number): [number, number] {
  const [W, H] = oriented(g, w, h), r = fitRect(g, w, h);
  return [Math.max(1, Math.round(r.w * W)), Math.max(1, Math.round(r.h * H))];
}

/** Column-major matrix from a position in the output (0..1) to a position in the source photo (0..1). */
export function cropMatrix(g: Geometry, w: number, h: number, whole = false): Float32Array {
  const [W, H] = oriented(g, w, h), r = whole ? FULL : fitRect(g, w, h);
  const c = Math.cos(radians(-g.angle)), s = Math.sin(radians(-g.angle));
  const at = (u: number, v: number) => {
    const x = (r.x + u * r.w - 0.5) * W, y = (r.y + v * r.h - 0.5) * H;
    let px = x * c - y * s, py = x * s + y * c;
    if (g.flip) px = -px;
    for (let i = 0; i < g.rot; i++) [px, py] = [-py, px];
    return [px / w + 0.5, py / h + 0.5];
  };
  const o = at(0, 0), i = at(1, 0), j = at(0, 1);
  return Float32Array.from([i[0] - o[0], i[1] - o[1], 0, j[0] - o[0], j[1] - o[1], 0, o[0], o[1], 1]);
}

/** A quarter turn to the left, as seen on screen. */
export function turn(g: Geometry): Geometry {
  const { x, y, w, h } = g.rect;
  return { ...g, rot: ((g.rot + (g.flip ? 3 : 1)) % 4) as Geometry['rot'], rect: { x: y, y: 1 - x - w, w: h, h: w }, ratio: g.ratio && 1 / g.ratio };
}

export const flip = (g: Geometry): Geometry => ({ ...g, flip: !g.flip, angle: -g.angle || 0, rect: { ...g.rect, x: 1 - g.rect.x - g.rect.w } });

/** The largest centred crop with this shape. Null means the photo's own shape. */
export function setRatio(g: Geometry, ratio: number | null, w: number, h: number): Geometry {
  const [W, H] = oriented(g, w, h), k = ratio ? ratio / (W / H) : 1, rw = Math.min(1, k), rh = Math.min(1, 1 / k);
  return { ...g, ratio, rect: { x: (1 - rw) / 2, y: (1 - rh) / 2, w: rw, h: rh } };
}

/** Moves or resizes the crop. dx and dy are fractions of the photo. */
export function dragCrop(g: Geometry, w: number, h: number, handle: Handle, dx: number, dy: number): Geometry {
  const [W, H] = oriented(g, w, h), start = fitRect(g, w, h), shape = g.ratio ? g.ratio / (W / H) : 0;
  const attempt = (t: number): Rect => {
    const mx = dx * t, my = dy * t;
    if (handle === 'move') return { ...start, x: start.x + mx, y: start.y + my };
    const west = handle.includes('w'), east = handle.includes('e'), north = handle[0] === 'n', south = handle[0] === 's';
    let nw = clamp(start.w + (east ? mx : west ? -mx : 0), MIN, 2), nh = clamp(start.h + (south ? my : north ? -my : 0), MIN, 2);
    if (shape) {
      if ((east || west) && (north || south)) { nw = Math.max(MIN, MIN * shape, (nw + nh * shape) / 2); nh = nw / shape; }
      else if (east || west) nh = nw / shape; else nw = nh * shape;
    }
    return {
      x: west ? start.x + start.w - nw : east ? start.x : start.x + (start.w - nw) / 2,
      y: north ? start.y + start.h - nh : south ? start.y : start.y + (start.h - nh) / 2, w: nw, h: nh,
    };
  };
  const ok = (r: Rect) => isInside(r, g.angle, W, H);
  let rect = attempt(1);
  if (!ok(rect)) {
    if (handle === 'move') {
      // slide along the edge: take as much of each direction as fits
      const slide = (from: Rect, ax: number, ay: number) => { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const t = (lo + hi) / 2; if (ok({ ...from, x: from.x + ax * t, y: from.y + ay * t })) lo = t; else hi = t; } return { ...from, x: from.x + ax * lo, y: from.y + ay * lo }; };
      rect = slide(slide(start, dx, 0), 0, dy);
    } else {
      let lo = 0, hi = 1;
      for (let i = 0; i < 20; i++) { const t = (lo + hi) / 2; if (ok(attempt(t))) lo = t; else hi = t; }
      rect = attempt(lo);
    }
  }
  return { ...g, rect };
}
