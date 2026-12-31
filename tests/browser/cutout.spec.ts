import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PHONE, tab } from './app';

const F = 'tests/fixtures/photos', PERSON = `${F}/1005.jpg`, BICYCLE = `${F}/76.jpg`, LAKE = `${F}/128.jpg`;
const subjects = (page: Page) => page.evaluate(() => (window as any).lightly.videoSubjects() as ({ box: number[]; touches: Record<string, boolean> } | null | undefined)[]);
const looked = async (page: Page, n: number) => { await expect.poll(async () => { const s = await subjects(page); return s.length === n && s.every((x) => x !== undefined); }, { timeout: 30000 }).toBe(true); return subjects(page); };
/** The color of one spot, given as fractions, at a moment of the video. */
const pixel = (page: Page, t: number, x: number, y: number) => page.evaluate(([t, x, y]) => { const c = (window as any).lightly.videoFrame(t, 270) as HTMLCanvasElement; return [...c.getContext('2d')!.getImageData(x * c.width, y * c.height, 1, 1).data.slice(0, 3)]; }, [t, x, y]);
async function choose(page: Page, template: string, files: string[]) {
  await page.goto('/'); await page.getByRole('button', { name: 'Make a video' }).click(); await expect(page.getByText('122 BPM')).toBeVisible({ timeout: 15000 });
  await tab(page, 'Template'); await page.getByRole('button', { name: new RegExp(`^${template}`) }).click(); await page.getByRole('button', { name: 'Pause' }).click(); await tab(page, 'Photos'); await page.locator('#video-photos').setInputFiles(files);
}
const near = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

test('finds people and things, and leaves a view without a subject whole', async ({ page }) => {
  test.setTimeout(60000); await choose(page, '3D Pop', [PERSON, BICYCLE, LAKE]); const [person, bicycle, lake] = await looked(page, 3);
  person!.box.forEach((v, i) => expect(Math.abs(v - [0.11, 0.24, 0.88, 1][i])).toBeLessThan(0.05)); expect(person!.touches).toEqual({ left: false, top: false, right: false, bottom: true });
  expect(bicycle!.box[0]).toBeGreaterThan(0.35); expect(lake).toBeNull(); await expect(page.getByText('No clear subject in photo 3, so it stays whole.')).toBeVisible();
});
test('takes the background away in the saved video too, and can keep it', async ({ page }) => {
  test.setTimeout(75000); await choose(page, 'Cut & Paste', [PERSON]); await looked(page, 1); const RED = [255, 77, 46];
  // above the head is the template's own background, and the jacket is still the photo
  expect(near(await pixel(page, 0.4, 0.5, 0.05), RED)).toBeLessThan(60); expect(near(await pixel(page, 0.4, 0.5, 0.8), RED)).toBeGreaterThan(120);
  await page.getByRole('button', { name: 'Save', exact: true }).click(); const [d] = await Promise.all([page.waitForEvent('download', { timeout: 45000 }), page.getByRole('button', { name: 'Make video' }).click()]);
  const seen = await page.evaluate(async (b64) => {
    const m = await import('/node_modules/.vite/deps/mediabunny.js' as string), input = new m.Input({ source: new m.BlobSource(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])), formats: m.ALL_FORMATS }), f = await new m.CanvasSink(await input.getPrimaryVideoTrack(), { width: 270, height: 480, fit: 'fill' }).getCanvas(0.4);
    return [0.05, 0.8].map((y) => [...f.canvas.getContext('2d').getImageData(135, y * 480, 1, 1).data.slice(0, 3)]);
  }, readFileSync(await d.path()).toString('base64'));
  expect(near(seen[0], RED)).toBeLessThan(60); expect(near(seen[1], RED)).toBeGreaterThan(120);
  await page.getByRole('button', { name: /^Photo 1,/ }).click(); await page.getByRole('menuitem', { name: 'Keep the background' }).click(); expect(near(await pixel(page, 0.4, 0.5, 0.35), RED)).toBeGreaterThan(60);
  await page.getByRole('button', { name: /^Photo 1,/ }).click(); await expect(page.getByRole('menuitem', { name: 'Cut out the subject' })).toBeVisible();
});
test('words can be typed, and are drawn around the subject', async ({ page }) => {
  test.setTimeout(60000); await choose(page, 'Big Words', [PERSON]); await looked(page, 1); const whole = () => page.evaluate(() => { const c = (window as any).lightly.videoFrame(1, 270) as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) n++; return n; });
  await tab(page, 'Template'); const words = page.getByLabel('Words'); await words.fill('i'); const thin = await whole(); await words.fill('WOW'); await expect.poll(whole).toBeGreaterThan(thin * 1.5);
});
test('says so and carries on when the cut-out tool can’t be loaded', async ({ page }) => {
  await page.route(/\.onnx/, (r) => r.abort()); await choose(page, 'Neon Pulse', [PERSON]); await expect(page.getByRole('status').filter({ hasText: 'could not be loaded' })).toBeVisible({ timeout: 15000 }); await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
});
test('cut-out templates fit a phone', async ({ page }) => {
  await page.setViewportSize(PHONE); await choose(page, 'Big Words', [PERSON]); await tab(page, 'Template');
  const [room, needs] = await page.locator('.panel').evaluate((e) => [e.clientHeight, e.scrollHeight]); expect(needs).toBeLessThanOrEqual(room); await page.getByLabel('Words').scrollIntoViewIfNeeded(); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); if (process.env.SCR) await page.screenshot({ path: `${process.env.SCR}/phone.png` });
});
