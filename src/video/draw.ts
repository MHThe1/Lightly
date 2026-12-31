import { canArrive, drawArrival, drawEffect } from './effects';
import { clamp, cover, ease, HEIGHT, soften, WIDTH, type Box, type Ctx, type Plate } from './place';
import type { Kind } from './templates';
import type { Cut, Timeline } from './timeline';

export { FPS, HEIGHT, WIDTH, type Plate } from './place';

/** Seconds each entrance takes, and how much of that comes before the beat so that it lands on it. */
const ENTER = { cut: [0, 0], flash: [0.22, 0], fade: [0.5, 0.5], slide: [0.24, 0.6], whip: [0.26, 0.6], zoom: [0.3, 0.3], arrive: [0.36, 1] } as const;

/** Stands in for a photo that has not been chosen yet. */
function empty(x: Ctx, b: Box, n: number, kind: Kind) {
  x.fillStyle = ['#2c2c2e', '#363638', '#242426'][n % 3]; x.fillRect(b.x, b.y, b.w, b.h);
  x.fillStyle = '#f5f5f7'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `600 150px "Inter Variable", system-ui, sans-serif`; x.fillText(String(n + 1), b.x + b.w / 2, b.y + b.h * 0.3 - 40);
  x.fillStyle = '#a1a1a6'; x.font = `500 46px "Inter Variable", system-ui, sans-serif`; x.fillText(kind, b.x + b.w / 2, b.y + b.h * 0.3 + 80);
}
function one(x: Ctx, cut: Cut, i: number, b: Box, plates: (Plate | undefined)[], p: number, jump: number) {
  const plate = plates[cut.slots[i]], { move } = cut.shot, k = ease(p) * 0.5 + p * 0.5;
  if (!plate) return empty(x, b, cut.slots[i], cut.shot.needs[i]);
  const zoom = (move === 'in' ? 1 + 0.1 * k : move === 'out' ? 1.1 - 0.1 * k : move === 'still' ? 1 + 0.03 * k : 1.08) * (1 + jump);
  cover(x, plate, b, zoom, move === 'left' ? 1 - 2 * k : move === 'right' ? 2 * k - 1 : 0, move === 'up' ? 1 - 2 * k : 0);
}
function drawCut(x: Ctx, tl: Timeline, cut: Cut, plates: (Plate | undefined)[], t: number, jump: number) {
  const p = clamp((t - cut.from) / (cut.to - cut.from)), full = { x: 0, y: 0, w: WIDTH, h: HEIGHT }, { layout, fx } = cut.shot, styled = fx && plates[cut.slots[0]];
  if (styled) { const beat = tl.pulses.filter((b) => b <= t + 1e-6).length - 1, second = tl.pulses.find((b) => b > cut.from + 1e-6) ?? Infinity; return drawEffect(x, tl, cut, styled, { p, jump, since: Math.max(0, t - cut.from), second: t - second, beat }); }
  if (layout === 'split') { const h = (HEIGHT - 12) / 2; x.fillStyle = '#fff'; x.fillRect(0, 0, WIDTH, HEIGHT); one(x, cut, 0, { ...full, h }, plates, p, jump); one(x, cut, 1, { ...full, y: h + 12, h }, plates, p, jump); return; }
  if (layout === 'full') return one(x, cut, 0, full, plates, p, jump);
  const plate = plates[cut.slots[0]]; if (!plate) return one(x, cut, 0, full, plates, p, jump);
  soften(x, plate); x.fillStyle = 'rgb(0 0 0 / .28)'; x.fillRect(0, 0, WIDTH, HEIGHT);
  const r = clamp(plate.image.width / plate.image.height, 0.7, 1.5), grow = 1 + jump, w = Math.min(920, 1240 * r) * grow, h = (Math.min(920, 1240 * r) / r) * grow, edge = 22, b = { x: (WIDTH - w) / 2, y: (HEIGHT - h) / 2, w, h };
  x.fillStyle = '#fff'; x.fillRect(b.x - edge, b.y - edge, w + 2 * edge, h + 2 * edge); one(x, cut, 0, b, plates, p, 0);
}
export const cutAt = (tl: Timeline, t: number) => { let i = tl.cuts.length - 1; while (i > 0 && t < tl.cuts[i].from) i--; return i; };

/** Draws one moment of the video on a canvas scaled to WIDTH by HEIGHT. The preview and the saved file both come from here, so they match. */
export function drawFrame(x: Ctx, tl: Timeline, plates: (Plate | undefined)[], t: number) {
  const { cuts, pulses, template } = tl, now = cutAt(tl, t), next = cuts[now + 1];
  let beat = 0; for (const p of pulses) if (p <= t + 1e-6) beat = p; const jump = template.pulse * Math.exp(-(t - beat) * 10);
  x.globalAlpha = 1;
  // an entrance may begin just before its beat, over the shot that is ending
  let i = now; if (next) { const [time, before] = ENTER[next.shot.enter]; if (t >= next.from - time * before && time) i = now + 1; }
  const cut = cuts[i], own = plates[cut.slots[0]], e = cut.shot.enter === 'arrive' && !canArrive(cut, own) ? 'zoom' : cut.shot.enter, [time, before] = ENTER[e], p = i && time ? clamp((t - cut.from + time * before) / time) : 1, prev = cuts[i - 1];
  if (p >= 1) { drawCut(x, tl, cut, plates, t, jump); if (e === 'arrive' && i) { x.globalAlpha = 0.45 * Math.exp((cut.from - t) * 18); x.fillStyle = '#fff'; x.fillRect(0, 0, WIDTH, HEIGHT); x.globalAlpha = 1; } return; }
  if (e === 'arrive') { drawCut(x, tl, prev, plates, t, jump); drawArrival(x, cut, own!, p, pulses.filter((b) => b <= cut.from + 1e-6).length - 1); return; }
  const s = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, side = i % 2 ? 1 : -1;
  if (e === 'flash') { drawCut(x, tl, cut, plates, t, jump); x.globalAlpha = (1 - p) ** 2 * 0.85; x.fillStyle = '#fff'; x.fillRect(0, 0, WIDTH, HEIGHT); x.globalAlpha = 1; return; }
  if (e === 'fade') { drawCut(x, tl, prev, plates, t, jump); x.globalAlpha = s; drawCut(x, tl, cut, plates, t, jump); x.globalAlpha = 1; return; }
  if (e === 'zoom') { drawCut(x, tl, prev, plates, t, jump); const k = 1.5 - 0.5 * ease(p); x.save(); x.globalAlpha = Math.min(1, p * 2.5); x.translate(WIDTH / 2, HEIGHT / 2); x.scale(k, k); x.translate(-WIDTH / 2, -HEIGHT / 2); drawCut(x, tl, cut, plates, t, 0); x.restore(); return; }
  // slide goes up, whip goes sideways with a few ghost copies for blur
  const [ax, ay] = e === 'slide' ? [0, HEIGHT] : [WIDTH * side, 0], ghosts = e === 'whip' ? 4 : 1, speed = p < 0.5 ? p * 2 : 2 - 2 * p;
  for (let g = 0; g < ghosts; g++) {
    const k = s - g * 0.045 * speed; x.globalAlpha = 1 / (g + 1);
    for (const [c, off] of [[prev, -k], [cut, 1 - k]] as const) { x.save(); x.translate(ax * off, ay * off); x.beginPath(); x.rect(0, 0, WIDTH, HEIGHT); x.clip(); drawCut(x, tl, c, plates, t, 0); x.restore(); }
  }
  x.globalAlpha = 1;
}

/** The liveliest part of a photo, so that a tall crop of a wide photo keeps its subject. */
export function findFocus(image: CanvasImageSource & { width: number; height: number }): [number, number] {
  const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(image, 0, 0, n, n);
  return focusOf(x.getImageData(0, 0, n, n).data, n);
}
/** The middle of the busiest stretch, about as wide as a tall crop. Of two subjects it takes one, not the gap between them. */
function busiest(v: number[], size: number): number {
  const n = v.length; let from = 0, top = -1;
  for (let i = 0; i + size <= n; i++) { let s = 0; for (let k = i; k < i + size; k++) s += v[k]; s *= 1 - 0.25 * Math.abs((i + size / 2) / n - 0.5) * 2; if (s > top * 1.0001) { top = s; from = i; } }
  let sum = 0, at = 0; for (let k = from; k < from + size; k++) { sum += v[k]; at += v[k] * (k + 0.5); } return sum ? at / sum / n : 0.5;
}
export function focusOf(d: ArrayLike<number>, n: number): [number, number] {
  const across = Array<number>(n).fill(0), down = Array<number>(n).fill(0), v = (x: number, y: number, k: number) => d[(y * n + x) * 4 + k];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    let edge = 0; for (let k = 0; k < 3; k++) edge += Math.abs(v(x + 1, y, k) - v(x - 1, y, k)) + Math.abs(v(x, y + 1, k) - v(x, y - 1, k)); across[x] += edge ** 1.5; down[y] += edge ** 1.5;
  }
  return [busiest(across, Math.round(n * 0.38)), busiest(down, Math.round(n * 0.6))];
}
