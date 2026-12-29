import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

declare global { interface Window { p: any } }
const jpg = readFileSync('tests/fixtures/photos/49.jpg').toString('base64');

async function ready(page: Page) {
  await page.goto('/tests/browser/blank.html');
  await page.evaluate(async (b64) => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const open = await load('/src/photo/open.ts'), save = await load('/src/engine/save.ts'), exif = await load('/src/photo/exif.ts'), edit = await load('/src/model/edit.ts');
    const jpeg = async (w: number, h: number, paint: (x: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      return new Uint8Array(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.95))).arrayBuffer());
    };
    const read = async (blob: Blob) => { const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d')!; x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
    Object.assign(window, { p: { ...open, ...save, ...exif, ...edit, jpeg, read, sample: new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'Island.jpg', { type: 'image/jpeg' }) } });
  }, jpg);
}
test.beforeEach(({ page }) => ready(page));

test('opens a photo with its name and size', async ({ page }) => {
  const r = await page.evaluate(async () => { const { openPhoto, sample } = window.p, a = await openPhoto(sample), b = await openPhoto(sample); return { name: a.name, w: a.width, h: a.height, same: a.fingerprint === b.fingerprint, len: a.fingerprint.length }; });
  expect(r).toEqual({ name: 'Island', w: 1800, h: 1200, same: true, len: 64 });
});
test('a sideways photo opens upright', async ({ page }) => {
  const size = await page.evaluate(async () => {
    const { jpeg, openPhoto } = window.p, raw = await jpeg(60, 40, (x: any) => x.fillRect(0, 0, 60, 40));
    // EXIF with orientation 6: turn right to view
    const app1 = [0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
    const p = await openPhoto(new File([raw.slice(0, 2), new Uint8Array(app1), raw.slice(2)], 'a.jpg')); return [p.width, p.height];
  });
  expect(size).toEqual([40, 60]);
});
test('a file that only pretends to be a photo is refused', async ({ page }) => {
  const name = await page.evaluate(() => window.p.openPhoto(new File(['hello'], 'photo.jpg')).catch((e: Error) => e.name));
  expect(name).toBe('CannotRead');
});
test('the HEIC decoder loads only when the browser cannot read the file', async ({ page }) => {
  const asked: string[] = []; page.on('request', (r) => { if (/heic/i.test(r.url())) asked.push(r.url()); });
  await page.evaluate(() => window.p.openPhoto(window.p.sample));
  expect(asked).toEqual([]);
  const name = await page.evaluate(() => { const b = new Uint8Array(64); b.set([0, 0, 0, 24, ...'ftypheic'].map((v) => (typeof v === 'string' ? v.charCodeAt(0) : v))); return window.p.openPhoto(new File([b], 'IMG_1.HEIC')).catch((e: Error) => e.name); });
  expect(name).toBe('CannotRead');
  expect(asked.length).toBeGreaterThan(0);
});
test('saves at the size asked for, and never enlarges', async ({ page }) => {
  const sizes = await page.evaluate(async () => {
    const { openPhoto, renderFull, sample, fresh } = window.p, photo = await openPhoto(sample), out = [];
    for (const longest of [null, 1080, 9000]) { const r = await renderFull(photo, fresh(), longest); const b = await createImageBitmap(r.blob); out.push([b.width, b.height, r.blob.type]); }
    return out;
  });
  expect(sizes).toEqual([[1800, 1200, 'image/jpeg'], [1080, 720, 'image/jpeg'], [1800, 1200, 'image/jpeg']]);
});
test('an unedited save looks like the original', async ({ page }) => {
  const mean = await page.evaluate(async () => {
    const { openPhoto, renderFull, sample, fresh, read } = window.p, a = await read(sample), b = await read((await renderFull(await openPhoto(sample), fresh(), null)).blob);
    let d = 0; for (let i = 0; i < a.data.length; i++) d += Math.abs(a.data[i] - b.data[i]); return d / a.data.length;
  });
  expect(mean).toBeLessThan(1);
});
test('a photo bigger than the graphics chip allows is saved in pieces with no seams', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { openPhoto, renderPixels, sample, fresh, setScalar } = window.p, photo = await openPhoto(sample);
    let e = fresh(); for (const [k, v] of [['clarity', 60], ['shadows', 50], ['vignette', -60], ['sharpen', 80], ['grain', 40], ['denoise', 30]] as const) e = setScalar(e, k, v);
    e.geo = { ...e.geo, angle: 6 };
    const whole = (await renderPixels(photo, e, null)).getContext('2d'), parts = (await renderPixels(photo, e, null, 512)).getContext('2d'), { width: w, height: h } = whole.canvas;
    const a = whole.getImageData(0, 0, w, h).data, b = parts.getImageData(0, 0, w, h).data; let worst = 0, over = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); worst = Math.max(worst, d); if (d > 2) over++; }
    return { worst, share: over / a.length };
  });
  expect(r.share).toBeLessThan(0.0005);
  expect(r.worst).toBeLessThanOrEqual(12);
});
test('the capture date survives', async ({ page }) => {
  const dates = await page.evaluate(async () => {
    const { jpeg, withDate, readDate, openPhoto, renderFull, fresh } = window.p, bytes = withDate(await jpeg(50, 50, () => {}), '2024:06:01 18:30:00');
    const photo = await openPhoto(new File([bytes], 'a.jpg')), out = await renderFull(photo, fresh(), null);
    return [photo.takenAt, readDate(new Uint8Array(await out.blob.arrayBuffer()))];
  });
  expect(dates).toEqual(['2024:06:01 18:30:00', '2024:06:01 18:30:00']);
});
test('an iPhone photo keeps its capture date', async ({ page }) => {
  const b64 = readFileSync('tests/fixtures/lake.heic').toString('base64');
  const date = await page.evaluate(async (d) => (await window.p.openPhoto(new File([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], 'IMG_2.HEIC'))).takenAt, b64);
  expect(date).toBe('2024:06:01 18:30:00');
});
test('a graphics reset during a save is an error, not a black photo', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { openPhoto, renderFull, sample, fresh } = window.p, photo = await openPhoto(sample), read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...a: any) { this.getExtension('WEBGL_lose_context')!.loseContext(); return (read as any).apply(this, a); };
    return renderFull(photo, fresh(), null).then(() => 'saved', (e: Error) => e.message);
  });
  expect(result).toBe('The photo could not be saved');
});
test('a cropped, shrunk save never needs a canvas the size of the whole photo', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { jpeg, openPhoto, renderPixels, fresh, setScalar } = window.p, flower = await createImageBitmap(window.p.sample);
    const photo = await openPhoto(new File([await jpeg(3600, 2400, (x: any) => x.drawImage(flower, 0, 0, 3600, 2400))], 'big.jpg'));
    const e = setScalar(fresh(), 'sharpen', 60); e.geo = { ...e.geo, rect: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 } };
    // imitates a phone that silently ignores drawing on canvases over 4.5 megapixels
    const proto = CanvasRenderingContext2D.prototype, draw = proto.drawImage; proto.drawImage = function (...a: any) { if (this.canvas.width * this.canvas.height <= 4.5e6) (draw as any).apply(this, a); };
    const data = async (limit?: number) => { const c = await renderPixels(photo, e, 1080, limit); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
    const a = await data(), b = await data(400); let sum = 0, over = 0; for (let i = 0; i < a.length; i++) { sum += i % 4 < 3 ? a[i] : 0; if (Math.abs(a[i] - b[i]) > 3) over++; }
    return { mean: sum / a.length, seams: over / a.length };
  });
  expect(r.mean).toBeGreaterThan(20); expect(r.seams).toBeLessThan(0.001);
});
test('sharpening is as strong in a small save as it looked on screen', async ({ page }) => {
  const [screen, file] = await page.evaluate(async () => {
    const { jpeg, openPhoto, renderPixels, scaled, fresh, setScalar, resolve } = window.p, { Engine } = await import(/* @vite-ignore */ '/src/engine/engine.ts' as string);
    const photo = await openPhoto(new File([await jpeg(3600, 2400, (x: any) => { let n = 7; for (let i = 0; i < 40000; i++) { n = (n * 16807) % 2147483647; x.fillStyle = `hsl(0 0% ${n % 100}%)`; x.fillRect(n % 3600, (n >> 8) % 2400, 9, 9); } })], 'dots.jpg'));
    const sharp = setScalar(fresh(), 'sharpen', 60), plain = fresh();
    const detail = (d: Uint8ClampedArray, w: number) => { let t = 0; for (let i = 4; i < d.length; i += 4) if ((i / 4) % w) t += Math.abs(d[i] - d[i - 4]); return t; };
    const engine = new Engine(document.createElement('canvas')); engine.setImage(scaled(photo, 4096), false);
    const onScreen = (e: any) => { const p = engine.picture(resolve(e), e.geo, 1080); return detail(p.data, p.width); };
    const saved = async (e: any) => { const c = await renderPixels(photo, e, 1080); return detail(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width); };
    return [onScreen(sharp) / onScreen(plain), (await saved(sharp)) / (await saved(plain))];
  });
  expect(Math.abs(file - screen)).toBeLessThan(0.08);
});
