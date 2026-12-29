import { resolve, type Edit } from '../model/edit';
import { withDate } from '../photo/exif';
import { makeCanvas, scaled, type Photo } from '../photo/open';
import { Engine } from './engine';
import { cropMatrix, cropSize } from './geometry';

/** Neighbouring pixels each piece needs so that sharpening matches across the joins. */
const PAD = 12;
/** Some phones can't hold a canvas bigger than this. */
const SAFE_AREA = 16_777_216;

export interface Saved { blob: Blob; width: number; height: number; reduced: boolean }

export function savedSize(p: Pick<Photo, 'width' | 'height'>, e: Edit, longest: number | null): [number, number] {
  const [w, h] = cropSize(e.geo, p.width, p.height), k = longest ? Math.min(1, longest / Math.max(w, h)) : 1;
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Renders from the original, in pieces when it is larger than one texture can be. */
export async function renderPixels(p: Photo, e: Edit, longest: number | null, limit = 4096, signal?: AbortSignal): Promise<HTMLCanvasElement> {
  const [w, h] = savedSize(p, e, longest), [out, ctx] = makeCanvas(w, h, p.wide), settings = resolve(e);
  const k = w / cropSize(e.geo, p.width, p.height)[0], sw = Math.max(1, Math.round(p.width * k)), sh = Math.max(1, Math.round(p.height * k)), fx = p.width / sw, fy = p.height / sh;
  const engine = new Engine(document.createElement('canvas'));
  try {
    engine.setImage(scaled(p, 2048), p.wide);
    const max = Math.min(limit, engine.maxTexture), step = Math.floor((max - 2 * PAD - 4) / 1.4143), m = cropMatrix(e.geo, sw, sh);
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const tw = Math.min(step, w - x), th = Math.min(step, h - y), tile = { x: x / w, y: y / h, w: tw / w, h: th / h };
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => { const a = tile.x + u * tile.w, b = tile.y + v * tile.h; return [(m[0] * a + m[3] * b + m[6]) * sw, (m[1] * a + m[4] * b + m[7]) * sh]; });
      const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
      const bx = Math.max(0, Math.floor(Math.min(...xs)) - PAD), by = Math.max(0, Math.floor(Math.min(...ys)) - PAD);
      const bw = Math.min(sw, Math.ceil(Math.max(...xs)) + PAD) - bx, bh = Math.min(sh, Math.ceil(Math.max(...ys)) + PAD) - by;
      const [piece, px] = makeCanvas(bw, bh, p.wide); px.drawImage(p.bitmap, bx * fx, by * fy, bw * fx, bh * fy, 0, 0, bw, bh); // shrunk piece by piece: the whole photo may be too big for one canvas
      engine.setPart(piece, { x: bx / sw, y: by / sh, w: bw / sw, h: bh / sh }, sw, sh, k);
      const pixels = engine.pixels(settings, e.geo, tw, th, { tile, size: [w, h] });
      if (!engine.healthy()) throw new Error('The graphics chip stopped');
      ctx.putImageData(pixels, x, y);
      if (!ctx.getImageData(x, y, 1, 1).data[3]) throw new Error('No memory for a picture this large');
      await new Promise((r) => setTimeout(r)); // let the screen breathe between pieces
      signal?.throwIfAborted();
    }
  } finally { engine.dispose(); }
  return out;
}

const toJpeg = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.93));

export async function renderFull(p: Photo, e: Edit, longest: number | null, signal?: AbortSignal): Promise<Saved> {
  const attempt = async (size: number | null) => {
    try { const c = await renderPixels(p, e, size, undefined, signal), blob = await toJpeg(c); return blob && { blob, width: c.width, height: c.height }; }
    catch (err) { signal?.throwIfAborted(); console.warn(err); return null; }
  };
  let done = await attempt(longest), reduced = false;
  const [w, h] = savedSize(p, e, longest);
  if (!done && w * h > SAFE_AREA) { reduced = true; done = await attempt(Math.floor(Math.max(w, h) * Math.sqrt(SAFE_AREA / (w * h)))); }
  signal?.throwIfAborted();
  if (!done) throw new Error('The photo could not be saved');
  const blob = p.takenAt ? new Blob([withDate(new Uint8Array(await done.blob.arrayBuffer()), p.takenAt)], { type: 'image/jpeg' }) : done.blob;
  return { ...done, blob, reduced };
}

export type Delivery = 'saved' | 'cancelled' | 'tap again';

/** The share sheet on phones, where "Save Image" lives; an ordinary download elsewhere. */
export async function deliver(files: File[]): Promise<Delivery> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    const tapped = navigator.userActivation?.isActive ?? true;
    try { await navigator.share({ files }); return 'saved'; }
    catch (e) {
      const name = (e as Error).name;
      if (name === 'AbortError') return 'cancelled';
      // Rendering can outlast the tap that asked for it. Chrome gives the same error for file types it won't share, like .xmp; those are downloaded.
      if (name === 'NotAllowedError' && !tapped) return 'tap again';
    }
  }
  for (const f of files) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    if (files.length > 1) await new Promise((r) => setTimeout(r, 250));
  }
  return 'saved';
}
