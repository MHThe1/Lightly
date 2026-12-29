import { readDate, readHeicDate } from './exif';

export interface Photo {
  name: string; fingerprint: string; bitmap: ImageBitmap; width: number; height: number;
  /** Taken in Display P3, as iPhone photos are. */
  wide: boolean;
  takenAt?: string;
}
export class CannotRead extends Error { constructor() { super('This file could not be opened as a photo'); this.name = 'CannotRead'; } }

const isHeic = (b: Uint8Array) => /^ftyp(heic|heix|hevc|heim|heis|mif1|msf1)/.test(String.fromCharCode(...b.subarray(4, 12)));

async function fingerprint(file: File): Promise<string> {
  const edge = 64 * 1024, data = await new Blob([`${file.size}:`, file.slice(0, edge), file.slice(Math.max(0, file.size - edge))]).arrayBuffer();
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Color profiles name themselves in the file header, in plain or two-byte text. */
function isWide(head: Uint8Array): boolean {
  const text = new TextDecoder('latin1').decode(head);
  return text.includes('Display P3') || text.includes([...'Display P3'].join('\0'));
}

async function decode(file: Blob, head: Uint8Array): Promise<ImageBitmap> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    if (!isHeic(head)) throw new CannotRead();
    try { const { heicTo } = await import('heic-to/csp'); return await heicTo({ blob: file, type: 'bitmap' }); }
    catch { throw new CannotRead(); }
  }
}

export async function openPhoto(file: File): Promise<Photo> {
  const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const bitmap = await decode(file, head), takenAt = isHeic(head) ? readHeicDate(new Uint8Array(await file.arrayBuffer())) : readDate(head);
  return {
    name: file.name.replace(/\.\w+$/, '') || 'Photo', fingerprint: await fingerprint(file), bitmap, width: bitmap.width, height: bitmap.height,
    wide: isWide(head), ...(takenAt && { takenAt }),
  };
}

export function makeCanvas(w: number, h: number, wide: boolean): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { colorSpace: wide ? 'display-p3' : 'srgb' }); if (!x) throw new Error('No memory for a picture this large');
  x.imageSmoothingQuality = 'high'; return [c, x];
}

/** A copy no longer than `longest`, small enough to edit smoothly. */
export function scaled(p: Pick<Photo, 'bitmap' | 'width' | 'height' | 'wide'>, longest: number): HTMLCanvasElement {
  const k = Math.min(1, longest / Math.max(p.width, p.height)), w = Math.max(1, Math.round(p.width * k)), h = Math.max(1, Math.round(p.height * k));
  const [c, x] = makeCanvas(w, h, p.wide); x.drawImage(p.bitmap, 0, 0, w, h); return c;
}
