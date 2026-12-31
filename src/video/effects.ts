import { clamp, ease, HEIGHT, lay, SCREEN, soften, spring, viewOf, WIDTH, type Box, type Ctx, type Plate, type View } from './place';
import { GRID, layers, type Subject } from './subject';
import type { Cut, Timeline } from './timeline';

// Effects that need the subject cut out. A photo without a clear subject gets a simpler version of each.
export const WORD_FONT = '900 100px "Inter Variable", system-ui, sans-serif';
export interface Moment { /** 0 to 1 through the shot. */ p: number; /** The kick on each beat, fading to 0. */ jump: number; /** Seconds since the shot began, and since its second count. */ since: number; second: number; /** Counts since the video began. */ beat: number }
const fade = (x: Ctx, a: number, draw: () => void) => { const was = x.globalAlpha; x.globalAlpha = was * a; draw(); x.globalAlpha = was; };
const shade = (x: Ctx, color: string, a: number) => { if (a > 0.003) fade(x, a, () => { x.fillStyle = color; x.fillRect(0, 0, WIDTH, HEIGHT); }); };

const tints = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
function tinted(edge: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const all = tints.get(edge) ?? new Map<string, HTMLCanvasElement>(); tints.set(edge, all); const known = all.get(color); if (known) return known;
  const c = document.createElement('canvas'); c.width = edge.width; c.height = edge.height; const x = c.getContext('2d')!; x.drawImage(edge, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); all.set(color, c); return c;
}

/** Where the world and the subject are. They start together, like the plain photo, and then drift apart. */
function views(plate: Plate, cut: Cut, m: Moment): { back: View; front: View } {
  const { move } = cut.shot, k = ease(m.p) * 0.6 + m.p * 0.4, side = move === 'left' ? 1 - 2 * k : move === 'right' ? 2 * k - 1 : 0, up = move === 'up' ? 1 - 2 * k : 0;
  if (cut.shot.fx === 'word') return { back: viewOf(plate, SCREEN, 1.12 - 0.08 * k, 0, -1), front: viewOf(plate, SCREEN, (move === 'out' ? 1.16 - 0.04 * k : 1.12 + 0.05 * k) * (1 + m.jump), 0, -1) }; // room above for the words
  const [b, f] = side || up ? [1.12, 1.24] : move === 'out' ? [1.05 + 0.1 * k, 1.34 - 0.17 * k] : move === 'still' ? [1.08, 1.12] : [1.2 - 0.14 * k, 1.2 + 0.16 * k];
  return { back: viewOf(plate, SCREEN, b * (1 + m.jump * 0.3), side * 0.4, up * 0.4), front: viewOf(plate, SCREEN, f * (1 + m.jump * 1.5), side, up) };
}

const heights = new WeakMap<Subject, Map<string, number | null>>();
/** Finds where the subject covers part of the words while every letter still shows. Null when there is no such place. `on` says how much of a spot on the screen is covered. */
export function wordHeight(on: (px: number, py: number) => number, w: number, h: number): number | null {
  let best: number | null = null, least = 9; const cols = 16, rows = 8;
  for (let y = HEIGHT * 0.07 + h / 2; y <= HEIGHT * 0.8 - h / 2; y += HEIGHT * 0.015) {
    let hid = 0, worst = 0; for (let i = 0; i < cols; i++) { let c = 0; for (let j = 0; j < rows; j++) c += on((WIDTH - w) / 2 + ((i + 0.5) * w) / cols, y - h / 2 + ((j + 0.5) * h) / rows) / rows; hid += c / cols; worst = Math.max(worst, c); }
    if (worst > 0.62) continue; const bad = Math.abs(hid - 0.2) + (0.1 * y) / HEIGHT; if (bad < least) { least = bad; best = y; }
  }
  return best;
}
/** Tall poster letters across the screen, which slam in and then drift. */
function drawWord(x: Ctx, word: string, y: (w: number, h: number) => number, m: Moment) {
  const { lines, sizes, high, w, h } = measure(x, word), hit = clamp(m.since / 0.16), grow = (1.5 - 0.5 * ease(hit)) * (1 + 0.03 * m.p + m.jump * 0.6);
  x.save(); x.font = WORD_FONT; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.globalAlpha *= clamp(hit * 1.6); x.translate(WIDTH / 2, y(w, h)); x.scale(grow, grow); x.fillStyle = '#fff';
  let at = -h / 2; lines.forEach((l, i) => { at += high[i]; x.save(); x.translate(0, at); x.scale(sizes[i], sizes[i] * TALL); x.fillText(l, 0, 0); x.restore(); at += GAP; }); x.restore();
}
const TALL = 1.35, GAP = 34;
/** Letters are 73 high at 100 pixels. */
function measure(x: Ctx, word: string) {
  const lines = word.toLocaleUpperCase().split(' '); x.save(); x.font = WORD_FONT; const wide = lines.map((l) => x.measureText(l).width); x.restore();
  const sizes = wide.map((l) => Math.min((WIDTH * 0.93) / l, (HEIGHT * (lines.length > 1 ? 0.34 / lines.length : 0.2)) / (73 * TALL))), high = sizes.map((k) => k * 73 * TALL);
  return { lines, sizes, high, w: Math.max(...wide.map((l, i) => l * sizes[i])), h: high.reduce((a, b) => a + b, 0) + GAP * (lines.length - 1) };
}

let ruler: CanvasRenderingContext2D | null = null;
/** Where this shot's words go. Found once, for where the subject is halfway, so that they do not wander. */
function wordPlace(cut: Cut, plate: Plate, s: Subject): number | null {
  ruler ??= document.createElement('canvas').getContext('2d')!; const { w, h } = measure(ruler, cut.word!), all = heights.get(s) ?? new Map<string, number | null>(), key = `${Math.round(w)} ${Math.round(h)} ${cut.shot.move}`; heights.set(s, all);
  if (!all.has(key)) { const v = views(plate, cut, { ...START, p: 0.5 }).front; all.set(key, wordHeight((px, py) => s.cover[clamp(Math.floor((v[1] + (py / HEIGHT) * v[3]) * GRID), 0, GRID - 1) * GRID + clamp(Math.floor((v[0] + (px / WIDTH) * v[2]) * GRID), 0, GRID - 1)], w, h)); }
  return all.get(key)!;
}

/** The subject and the world behind it move apart, with words or a glowing outline between them. */
function depth(x: Ctx, tl: Timeline, cut: Cut, plate: Plate, m: Moment) {
  const { back, front } = views(plate, cut, m), s = plate.subject;
  if (!s) { lay(x, plate.image, back); if (cut.word) { shade(x, '#000', 0.25); drawWord(x, cut.word, () => HEIGHT * 0.5, m); } return; }
  const l = layers(plate.image, s); lay(x, plate.image, back); lay(x, l.patch, back); shade(x, '#000', cut.word ? 0.3 : 0.05 + 0.2 * m.p + (tl.template.glow ? 0.2 : 0));
  const y = cut.word ? wordPlace(cut, plate, s) : null; if (cut.word && y !== null) drawWord(x, cut.word, () => y, m);
  halo(x, tl, cut, s, m, (img, k) => around(x, s, front, k, () => lay(x, img, front))); lay(x, l.front, front);
  if (cut.word && y === null) drawWord(x, cut.word, (_, h) => HEIGHT * 0.86 - h / 2, m); // it fills the picture, so the words go in front
}
/** An outline that lights up on each beat, for templates that have one. */
function halo(x: Ctx, tl: Timeline, cut: Cut, s: Subject, m: Moment, draw: (image: HTMLCanvasElement, grow: number) => void) {
  const { glow, pulse } = tl.template; if (!glow) return; const kick = clamp(m.jump / pulse), c = tinted(s.edge, glow[cut.n % glow.length]);
  for (const [k, a] of [[1.05, 0.25], [1.02, 0.4], [1, 1]]) fade(x, a * (0.35 + 0.65 * kick), () => draw(c, k + 0.03 * kick));
}
/** Draws something a little larger, growing from the subject's middle. */
function around(x: Ctx, s: Subject, v: View, k: number, draw: () => void) {
  const cx = ((s.focus[0] - v[0]) / v[2]) * WIDTH, cy = ((s.focus[1] - v[1]) / v[3]) * HEIGHT; x.save(); x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy); draw(); x.restore();
}
/** The world loses its color on the shot's second count, and the subject keeps it. */
function splash(x: Ctx, cut: Cut, plate: Plate, m: Moment) {
  const { move } = cut.shot, k = ease(m.p), z = (move === 'out' ? 1.14 - 0.08 * k : 1.04 + 0.08 * k), side = move === 'left' ? 1 - 2 * k : move === 'right' ? 2 * k - 1 : 0, s = plate.subject;
  const drained = cut.shot.beats > 1 ? clamp(m.second / 0.12) : 1, back = viewOf(plate, SCREEN, z * (1 + m.jump * 0.3), side * 0.7);
  lay(x, plate.image, back); if (s && drained) lay(x, layers(plate.image, s).patch, back);
  // blending with gray takes the color out and leaves the light as it was
  if (drained) { const was = x.globalCompositeOperation; x.globalCompositeOperation = 'saturation'; shade(x, '#808080', drained); x.globalCompositeOperation = was; if (s) shade(x, '#000', 0.22 * drained); }
  if (s && drained) lay(x, layers(plate.image, s).front, viewOf(plate, SCREEN, z * (1 + 0.05 * drained + m.jump * 1.5), side));
  if (cut.shot.beats > 1 && m.second >= 0) shade(x, '#fff', 0.55 * Math.exp(-m.second * 16));
}

/** The box a cut-out fills when its background is gone. Sides that were cut off by the photo's edge are pushed off the screen. */
export function stand(s: Subject, iw: number, ih: number) {
  const [l, t, r, b] = s.box, w = (r - l) * iw, h = (b - t) * ih, { left, right, bottom } = s.touches;
  const k = left && right ? (WIDTH * 1.04) / w : Math.min((WIDTH * (left || right ? 0.9 : 0.94)) / w, (HEIGHT * (bottom ? 0.74 : 0.6)) / h);
  const x = left && !right ? -WIDTH * 0.02 : right && !left ? WIDTH * 1.02 - w * k : (WIDTH - w * k) / 2, y = bottom ? HEIGHT * 1.03 - h * k : (HEIGHT - h * k) / 2;
  return { k, x: x - l * iw * k, y: y - t * ih * k, foot: [left === right ? x + (w * k) / 2 : left ? 0 : WIDTH, bottom ? HEIGHT : y + (h * k) / 2] as const };
}
/** A cut-out with nothing above it cut off can stand on its own. */
const stands = (s?: Subject | null): s is Subject => !!s && !s.touches.top;
function sticker(x: Ctx, plate: Plate, m: Moment, arrived: boolean, echo?: string) {
  const s = plate.subject, land = arrived ? 1 : 0.55 + 0.45 * spring(clamp(m.since / 0.24)), grow = land * (1 + m.jump + 0.03 * m.p), lean = ((m.beat % 2 ? 1 : -1) * 2.2 * Math.PI) / 180;
  if (!stands(s)) { // a print with a white border stands in
    const r = clamp(plate.image.width / plate.image.height, 0.7, 1.4), w = Math.min(860, 1180 * r), h = w / r; x.save(); x.translate(WIDTH / 2, HEIGHT / 2); x.scale(grow, grow); x.rotate(lean); x.fillStyle = '#fff'; x.fillRect(-w / 2 - 26, -h / 2 - 26, w + 52, h + 52); const b = { x: -w / 2, y: -h / 2, w, h }; lay(x, plate.image, viewOf(plate, b, 1), b); x.restore(); return;
  }
  const { width: iw, height: ih } = plate.image, at = stand(s, iw, ih), b = { x: at.x, y: at.y, w: iw * at.k, h: ih * at.k }, all: View = [0, 0, 1, 1], turn = s.touches.left || s.touches.right ? 0 : lean;
  // cut off on both sides it can't shrink without showing that, so it rises instead
  const wide = s.touches.left && s.touches.right, size = wide ? Math.max(1, grow) : grow, rise = wide ? (1 - Math.min(1, land)) * HEIGHT : 0;
  const place = (dx: number, draw: () => void) => { x.save(); x.translate(at.foot[0] + dx, at.foot[1] + rise); x.scale(size, size); x.rotate(turn); x.translate(-at.foot[0], -at.foot[1]); draw(); x.restore(); };
  if (echo) for (const [d, a] of [[2, 0.45], [1, 0.8]]) for (const way of [-1, 1]) fade(x, a, () => place(way * d * 95 * ease(clamp(m.since / 0.45)), () => lay(x, tinted(s.edge, echo), all, b)));
  place(0, () => { lay(x, s.edge, all, b); lay(x, layers(plate.image, s).front, all, b); });
}
/** Where a photo sits when its subject breaks out of it, and the frame around the rest. */
function frameOf(s: Subject, iw: number, ih: number) {
  const [l, t, r, b] = s.box, { left, right } = s.touches, w = (r - l) * iw, h = (b - t) * ih, both = left && right, k = both ? (WIDTH * 1.04) / w : Math.min((WIDTH * 0.92) / w, (HEIGHT * 0.66) / h);
  const x = (both ? -WIDTH * 0.02 : left ? -WIDTH * 0.02 : right ? WIDTH * 1.02 - w * k : (WIDTH - w * k) / 2) - l * iw * k, top = Math.max(HEIGHT * 0.12, HEIGHT * 0.53 - (h * k) / 2), y = top - t * ih * k;
  const x0 = Math.max(left ? -60 : 64, x), x1 = Math.min(right ? WIDTH + 60 : WIDTH - 64, x + iw * k), y0 = Math.max(y, top + Math.min(h * k * 0.3, 420)), y1 = Math.min(HEIGHT - 110, y + ih * k, top + h * k + 90);
  return { photo: { x, y, w: iw * k, h: ih * k } as Box, card: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } as Box, top };
}
/** The photo sits in a frame, and the subject is bigger than the frame can hold. */
function card(x: Ctx, tl: Timeline, cut: Cut, plate: Plate, s: Subject, m: Moment) {
  const { width: iw, height: ih } = plate.image, { photo, card: c, top } = frameOf(s, iw, ih), k = ease(m.p), l = layers(plate.image, s), all: View = [0, 0, 1, 1], edge = 16, foot = c.y + c.h;
  soften(x, plate); shade(x, '#000', 0.42); if (cut.word) drawWord(x, cut.word, (_, h) => Math.max(HEIGHT * 0.05 + h / 2, top - h * 0.12), m);
  const grown = (z: number, draw: () => void) => { x.save(); x.translate(WIDTH / 2, foot); x.scale(z, z); x.translate(-WIDTH / 2, -foot); draw(); x.restore(); };
  x.fillStyle = '#fff'; x.fillRect(c.x - edge, c.y - edge, c.w + 2 * edge, c.h + 2 * edge); x.save(); x.beginPath(); x.rect(c.x, c.y, c.w, c.h); x.clip(); grown(1.06 - 0.04 * k, () => { lay(x, plate.image, all, photo); lay(x, l.patch, all, photo); }); shade(x, '#000', 0.12); x.restore();
  // below the frame's lower edge nothing may stick out, or cut-off legs would show
  x.save(); x.beginPath(); x.rect(-200, -HEIGHT, WIDTH + 400, HEIGHT + foot); x.clip(); grown(1.01 + 0.09 * k + m.jump * 1.5, () => { halo(x, tl, cut, s, m, (img, z) => grown(z, () => lay(x, img, all, photo))); lay(x, l.front, all, photo); }); x.restore();
}
/** Subjects also break out of a frame when a tall crop would cut off their ends, or when they leave no room for the words. */
const framed = (cut: Cut, plate: Plate, s: Subject) => !s.touches.top && (cut.shot.fx === 'card' || (!!cut.word && wordPlace(cut, plate, s) === null) || ((cut.shot.fx === 'depth' || cut.shot.fx === 'word') && (s.box[2] - s.box[0]) * plate.image.width > ((plate.image.height * WIDTH) / HEIGHT) * 1.15));
/** The background is gone: a sticker on turning sunbeams, which leans the other way on every beat. */
function pop(x: Ctx, tl: Timeline, cut: Cut, plate: Plate, m: Moment, arrived: boolean) {
  const colors = tl.template.colors!, color = colors[cut.n % colors.length], next = colors[(cut.n + 2) % colors.length]; x.fillStyle = color; x.fillRect(0, 0, WIDTH, HEIGHT);
  x.save(); x.globalAlpha *= 0.16; x.fillStyle = '#fff'; x.translate(WIDTH / 2, HEIGHT * 0.56); x.rotate(m.since * 0.25 + cut.n); for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 1500, (i * Math.PI) / 6, ((i + 0.5) * Math.PI) / 6); x.fill(); } x.restore();
  sticker(x, plate, m, arrived, next);
}

export function drawEffect(x: Ctx, tl: Timeline, cut: Cut, plate: Plate, m: Moment) {
  const { fx, enter } = cut.shot, s = plate.subject;
  if (fx === 'splash') splash(x, cut, plate, m); else if (fx === 'pop') pop(x, tl, cut, plate, m, enter === 'arrive'); else if (s && framed(cut, plate, s)) card(x, tl, cut, plate, s, m); else depth(x, tl, cut, plate, m);
}
const START: Moment = { p: 0, jump: 0, since: 0, second: -1, beat: 0 };
const openingView = (cut: Cut, plate: Plate): View => { const { fx, move } = cut.shot; return fx === 'splash' ? viewOf(plate, SCREEN, move === 'out' ? 1.14 : 1.04, move === 'left' ? 1 : move === 'right' ? -1 : 0) : views(plate, cut, START).front; };
/** Whether a shot's subject can jump into the shot before it: not when its top is cut off, which would show. */
export function canArrive(cut: Cut, plate?: Plate): boolean {
  const s = plate?.subject; if (!s || s.touches.top) return false; return cut.shot.fx === 'pop' || framed(cut, plate, s) || s.box[1] > openingView(cut, plate)[1] + 0.01;
}
/** The next subject leaps in over the shot that is ending, and its own world appears on the beat. `p` runs from 0 to 1. */
export function drawArrival(x: Ctx, cut: Cut, plate: Plate, p: number, beat: number) {
  const s = plate.subject!, k = spring(clamp(p * 1.15)), { width: iw, height: ih } = plate.image; shade(x, '#000', 0.4 * clamp(p * 2));
  const inFrame = cut.shot.fx !== 'pop' && framed(cut, plate, s), v = openingView(cut, plate), all: View = [0, 0, 1, 1];
  // a subject cut off at a side stays against that side and only rises; a whole one also grows
  const held = cut.shot.fx === 'pop' || inFrame ? s.touches.left || s.touches.right : s.box[0] < v[0] + 0.01 || s.box[2] > v[0] + v[2] - 0.01, size = held ? 1 : 0.7 + 0.3 * k;
  x.save(); x.globalAlpha *= clamp(p * 5); x.translate(WIDTH / 2, HEIGHT); x.scale(size, size); x.translate(-WIDTH / 2, -HEIGHT + (1 - k) * HEIGHT * 0.75);
  if (cut.shot.fx === 'pop') sticker(x, plate, { ...START, beat }, true);
  else if (inFrame) { const f = frameOf(s, iw, ih); x.beginPath(); x.rect(-WIDTH, -HEIGHT, WIDTH * 3, HEIGHT + f.card.y + f.card.h); x.clip(); lay(x, s.edge, all, f.photo); lay(x, layers(plate.image, s).front, all, f.photo); }
  else { lay(x, s.edge, v); lay(x, layers(plate.image, s).front, v); }
  x.restore();
}
