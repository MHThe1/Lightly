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
