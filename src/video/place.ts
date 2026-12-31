import type { Subject } from './subject';

export const WIDTH = 1080, HEIGHT = 1920, FPS = 30;
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Picture = CanvasImageSource & { width: number; height: number };
/** A finished photo, the point that must stay in view, as fractions, and its subject if that has been cut out. */
export interface Plate { image: Picture; focus: [number, number]; subject?: Subject | null }
export interface Box { x: number; y: number; w: number; h: number }
/** The part of a photo that is on show, as fractions of it. */
export type View = [x: number, y: number, w: number, h: number];
export const SCREEN: Box = { x: 0, y: 0, w: WIDTH, h: HEIGHT };

export const ease = (t: number) => 1 - (1 - t) ** 3, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Overshoots a little before it settles. */
export const spring = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/** The view that fills a box, kept around the focus. `zoom` is 1 or more; `dx` and `dy` slide across what is spare, -1 to 1. */
export function viewOf(p: Plate, b: Box, zoom: number, dx = 0, dy = 0): View {
  const { width: iw, height: ih } = p.image, k = Math.max(b.w / iw, b.h / ih) * zoom, sw = b.w / k, sh = b.h / k, spareX = iw - sw, spareY = ih - sh;
  return [clamp(p.focus[0] * iw - sw / 2 + dx * Math.min(spareX, sw * 0.2) * 0.5, 0, spareX) / iw, clamp(p.focus[1] * ih - sh / 2 + dy * Math.min(spareY, sh * 0.2) * 0.5, 0, spareY) / ih, sw / iw, sh / ih];
}
/** Draws that part of a photo, or of any mask or layer of the same photo. */
export const lay = (x: Ctx, image: Picture, v: View, b: Box = SCREEN) => x.drawImage(image, v[0] * image.width, v[1] * image.height, v[2] * image.width, v[3] * image.height, b.x, b.y, b.w, b.h);
export const cover = (x: Ctx, p: Plate, b: Box, zoom: number, dx: number, dy: number) => lay(x, p.image, viewOf(p, b, zoom, dx, dy), b);

const softened = new WeakMap<object, HTMLCanvasElement>();
function soft(p: Plate): HTMLCanvasElement {
  const known = softened.get(p.image); if (known) return known;
  const c = document.createElement('canvas'); c.width = 9; c.height = 16; cover(c.getContext('2d')!, p, { x: 0, y: 0, w: 9, h: 16 }, 1, 0, 0); softened.set(p.image, c); return c;
}
/** Fills the screen with a soft copy: shrunk to a few pixels and stretched back, which looks blurred everywhere and costs almost nothing. */
export function soften(x: Ctx, p: Plate) { const tiny = soft(p); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(tiny, 0, 0, tiny.width, tiny.height, -60, -60, WIDTH + 120, HEIGHT + 120); }
