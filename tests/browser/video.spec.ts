import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { openPhoto, PHONE, tab } from './app';

/** A song with a click on every beat: 120 BPM from 0.4 seconds, the first of each bar lower and louder. */
function clicks(seconds = 24) {
  const rate = 22050, n = seconds * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / rate - 0.4, k = Math.floor(t * 2), s = t - k / 2; if (t >= 0) b.writeInt16LE(Math.round((k % 4 ? 14000 : 26000) * Math.sin(2 * Math.PI * (k % 4 ? 900 : 90) * s) * Math.exp(-s * 22)), 44 + i * 2); }
  return { name: 'Clicks.wav', mimeType: 'audio/wav', buffer: b };
}
/** Plain pictures, so that a frame's color says which photo it shows. */
const COLORS = ['#c81e1e', '#1ec81e', '#1e1ec8', '#c8c81e', '#1ec8c8', '#c81ec8', '#e0e0e0', '#202020', '#e07820', '#7820e0', '#207850', '#905030'];
async function plain(page: Page, n: number) {
  const made = await page.evaluate((colors) => colors.map((c) => { const x = document.createElement('canvas'); x.width = 600; x.height = 900; const g = x.getContext('2d')!; g.fillStyle = c; g.fillRect(0, 0, 600, 900); return x.toDataURL('image/png').split(',')[1]; }), COLORS.slice(0, n));
  return made.map((d, i) => ({ name: `${i + 1}.png`, mimeType: 'image/png', buffer: Buffer.from(d, 'base64') }));
}
async function begin(page: Page) { await page.goto('/'); await page.getByRole('button', { name: 'Make a video' }).click(); await expect(page.getByText('122 BPM')).toBeVisible({ timeout: 15000 }); }
async function make(page: Page) {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.getByRole('button', { name: 'Make video' }).click()]); return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
}
/** Opens a finished video and lists its tracks and the color in the middle of every frame. */
const inspect = (page: Page, data: Buffer) => page.evaluate(async (b64) => {
  const m = await import('/node_modules/.vite/deps/mediabunny.js' as string), bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), input = new m.Input({ source: new m.BlobSource(new Blob([bytes])), formats: m.ALL_FORMATS });
  const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack(), frames: { t: number; rgb: number[] }[] = [];
  for await (const f of new m.CanvasSink(v, { width: 36, height: 64, fit: 'fill' }).canvases()) frames.push({ t: f.timestamp, rgb: [...f.canvas.getContext('2d').getImageData(18, 32, 1, 1).data.slice(0, 3)] });
  return { size: [v.displayWidth ?? (await v.getDisplayWidth()), v.displayHeight ?? (await v.getDisplayHeight())], codec: v.codec ?? (await v.getCodec()), sound: a && (a.codec ?? (await a.getCodec())), length: await input.computeDuration(), frames };
}, data.toString('base64'));

test('a video shows each photo on its beat, with the music', async ({ page }) => {
  test.setTimeout(60000); await begin(page); await page.locator('#video-song').setInputFiles(clicks()); await expect(page.getByText('120 BPM')).toBeVisible({ timeout: 15000 });
  await tab(page, 'Template'); await page.getByRole('button', { name: /Beat Drop/ }).click(); await tab(page, 'Photos'); await page.locator('#video-photos').setInputFiles(await plain(page, 12)); await expect(page.getByText('All 12 photos are in.')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Original', exact: true }).click(); await page.waitForTimeout(600);
  const { name, data } = await make(page), v = await inspect(page, data); expect(name).toBe('Beat Drop - Lightly.mp4');
  expect(v).toMatchObject({ size: [1080, 1920], codec: 'avc', sound: 'aac' }); expect(Math.abs(v.length - 8)).toBeLessThan(0.1);
  // counts in the template: 2 2 1 1 1 1 2 1 1 1 1 2, half a second each
  let at = 0; const starts = [2, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2].map((n) => { const s = at; at += n / 2; return s; });
  const want = COLORS.map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))), shows = (rgb: number[]) => want.reduce((b, w, i) => { const d = Math.hypot(...w.map((x, k) => x - rgb[k])); return d < b[0] ? [d, i] : b; }, [1e9, -1])[1];
  starts.forEach((s, i) => { const end = starts[i + 1] ?? 8, middle = v.frames.find((f) => f.t >= (s + end) / 2)!; expect(shows(middle.rgb), `photo at ${s}s`).toBe(i); });
  for (const i of [2, 3, 4, 5, 7, 8, 9, 10]) { const first = v.frames.find((f) => f.t > starts[i] - 0.2 && shows(f.rgb) === i)!; expect(Math.abs(first.t - starts[i]) * 1000, `cut ${i + 1}`).toBeLessThan(34); }
});
test('makes sound without the browser’s own encoder, and can leave sound out', async ({ page }) => {
  test.setTimeout(60000); await page.addInitScript(() => { delete (window as any).AudioEncoder; }); await begin(page);
  await tab(page, 'Photos'); await page.locator('#video-photos').setInputFiles(await plain(page, 2)); await expect(page.getByText('2 of 12 added')).toBeVisible();
  expect((await inspect(page, (await make(page)).data)).sound).toBe('aac');
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByLabel('Without sound').check();
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.getByRole('button', { name: 'Make video' }).click()]); expect((await inspect(page, readFileSync(await d.path()))).sound).toBeNull();
});
test('says how many photos are needed, and photos can be moved, removed and put back', async ({ page }) => {
  await begin(page); await tab(page, 'Photos'); await expect(page.getByText(/^Add 12 photos: /)).toBeVisible(); await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.locator('#video-photos').setInputFiles(await plain(page, 3)); await expect(page.getByText('3 of 12 added. They repeat until you add 9 more.')).toBeVisible();
  const menu = async (n: number, item: string) => { await page.getByRole('button', { name: new RegExp(`^Photo ${n},`) }).click(); await page.getByRole('menuitem', { name: item }).click(); };
  await menu(1, 'Move later'); await expect(page.getByRole('button', { name: 'Photo 1, 2.png' })).toBeVisible();
  await menu(1, 'Remove'); await expect(page.getByText('2 of 12 added')).toBeVisible(); await page.getByRole('status').getByRole('button', { name: 'Undo' }).click(); await expect(page.getByText('3 of 12 added')).toBeVisible();
});
test('a photo edited in Lightly keeps its edit', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Vivid', exact: true }).click(); await page.getByRole('button', { name: 'Library' }).click(); await page.getByRole('button', { name: 'Make a video' }).click(); await expect(page.getByText('122 BPM')).toBeVisible({ timeout: 15000 });
  await page.locator('#video-photos').setInputFiles(['tests/fixtures/photos/128.jpg', 'tests/fixtures/photos/49.jpg']); await tab(page, 'Photos'); await expect(page.getByText('2 of 12 added')).toBeVisible();
  expect(await page.evaluate(() => (window as any).lightly.videoLooks())).toEqual(['brilliant/vivid', 'street/wet-asphalt']);
});
test('plays, moves along the song by keyboard, and refuses a file that is not a song', async ({ page }) => {
  await begin(page); await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible(); await page.getByRole('button', { name: 'Pause' }).click();
  const wave = page.getByRole('slider', { name: 'Where the video starts in the song' }), before = await wave.getAttribute('aria-valuetext'); await wave.focus(); await page.keyboard.press('PageUp'); await expect(wave).not.toHaveAttribute('aria-valuetext', before!);
  await page.locator('#video-song').setInputFiles({ name: 'x.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not a song') }); await expect(page.getByRole('status').filter({ hasText: 'could not be played' })).toBeVisible(); await expect(page.getByText('122 BPM')).toBeVisible();
});
test('fits a phone', async ({ page }) => {
  await page.setViewportSize(PHONE); await begin(page);
  for (const name of ['Music', 'Template', 'Photos']) { await tab(page, name); const [room, needs] = await page.locator('.panel').evaluate((e) => [e.clientHeight, e.scrollHeight]); expect(needs, name).toBeLessThanOrEqual(room); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/p-${name}.png` }); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
test('on a phone the library buttons sit clear of its title', async ({ page }) => {
  await page.setViewportSize(PHONE); await openPhoto(page); await page.getByRole('button', { name: 'Library' }).click();
  const title = (await page.getByRole('heading', { name: 'Library' }).boundingBox())!; if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/lib.png` });
  for (const name of ['Make a video', 'Open photo']) { const b = (await page.getByRole('button', { name }).boundingBox())!; expect(b.y).toBeGreaterThanOrEqual(title.y + title.height); expect(b.x + b.width).toBeLessThanOrEqual(390); }
});
