import type { Look, Seen } from './cutter';
import { fillHole, grow, type Shape } from './mask';

/** A photo's subject. It depends on the crop alone, so one serves every look and every size of the same photo. */
export interface Subject extends Shape { /** Opaque where the subject is. */ mask: HTMLCanvasElement; /** The same, a little larger and white: a sticker's border. */ edge: HTMLCanvasElement; focus: [number, number]; /** How much of each square in a GRID by GRID table it covers. */ cover: Float32Array }
export const GRID = 40;

const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: true })!] as const; };
const read = (image: CanvasImageSource, w: number, h: number) => { const [, x] = sheet(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
function stencil(m: ArrayLike<number>, w: number, h: number): HTMLCanvasElement {
  const [c, x] = sheet(w, h), d = x.createImageData(w, h); d.data.fill(255); for (let i = 0; i < m.length; i++) d.data[i * 4 + 3] = m[i] * 255; x.putImageData(d, 0, 0); return c;
}

// ---------- finding it ----------
let worker: Worker | null = null, nextId = 1, idle = 0; const waiting = new Map<number, [(s: Seen) => void, (e: Error) => void]>();
function ask(q: Omit<Look, 'id'>): Promise<Seen> {
  clearTimeout(idle);
  if (!worker) {
    worker = new Worker(new URL('./cutter.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Seen>) => { const w = waiting.get(data.id); waiting.delete(data.id); if (!waiting.size) idle = window.setTimeout(rest, 20000); if ('problem' in data) w?.[1](new Error(data.problem)); else w?.[0](data); };
    worker.onerror = (e) => { const all = [...waiting.values()]; waiting.clear(); rest(); for (const [, fail] of all) fail(new Error(e.message || 'The cut-out worker stopped')); };
  }
  return new Promise((done, fail) => { const id = nextId++; waiting.set(id, [done, fail]); worker!.postMessage({ ...q, id } satisfies Look, [q.thing.buffer, q.person.buffer, q.photo.buffer] as Transferable[]); });
}
/** The models take a lot of memory, so they go once nothing has been asked for a while. */
function rest() { worker?.terminate(); worker = null; }

/** Finds the subject, or null when the photo has no clear one. */
export async function findSubject(image: CanvasImageSource & { width: number; height: number }): Promise<Subject | null> {
  const k = Math.min(1, 640 / Math.max(image.width, image.height)), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k));
  const seen = await ask({ thing: read(image, 320, 320), person: read(image, 256, 256), photo: read(image, w, h), w, h }); if (!('mask' in seen)) return null;
  const mask = stencil(seen.mask, w, h), { box } = seen.shape, d = read(mask, GRID, GRID);
  return { ...seen.shape, mask, edge: stencil(seen.edge, w, h), focus: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], cover: Float32Array.from({ length: GRID * GRID }, (_, i) => d[i * 4 + 3] / 255) };
}

// ---------- using it ----------
/** `front` is the subject alone. `patch` hides it in the photo, so that what is behind can move on its own. */
export interface Layers { front: HTMLCanvasElement; patch: HTMLCanvasElement }
const made = new WeakMap<object, Layers>();
export function layers(image: CanvasImageSource & { width: number; height: number }, s: Subject): Layers {
  const known = made.get(image); if (known) return known;
  const front = document.createElement('canvas'); front.width = image.width; front.height = image.height; const x = front.getContext('2d')!;
  x.drawImage(image, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(s.mask, 0, 0, front.width, front.height);
  const k = 256 / Math.max(image.width, image.height), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k)), m = read(s.mask, w, h);
  const hole = grow(Float32Array.from({ length: w * h }, (_, i) => m[i * 4 + 3] / 255), w, h, 5), [patch, p] = sheet(w, h), d = new ImageData(read(image, w, h), w, h);
  fillHole(d.data, hole, w, h); for (let i = 0; i < w * h; i++) d.data[i * 4 + 3] = hole[i] * 255; p.putImageData(d, 0, 0);
  const all = { front, patch }; made.set(image, all); return all;
}
