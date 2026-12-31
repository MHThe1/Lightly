import { readFileSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// These run against the real build, with the same security headers as the live site.
const PHOTO = 'tests/fixtures/photos/128.jpg', HEIC = 'tests/fixtures/lake.heic';
const ready = '.photo[data-ready="true"]';

test('after one visit the whole app works offline', async ({ page, context }) => {
  await page.goto('/'); await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true); await page.reload();
  await page.locator('#photo-file').setInputFiles(PHOTO); await page.locator(ready).waitFor();
  await page.getByRole('button', { name: 'Pop', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save photo' }).click()]);
  expect(d.suggestedFilename()).toBe('128 - Lightly.jpg');
});
test('an iPhone HEIC photo opens, and nothing breaks the security policy', async ({ page }) => {
  const problems: string[] = []; page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/'); await page.locator('#photo-file').setInputFiles(HEIC); await page.locator(ready).waitFor();
  await page.getByRole('tab', { name: 'Adjust' }).click(); await page.getByRole('tab', { name: 'Crop' }).click();
  expect(problems).toEqual([]);
});
test('a video can be made offline, within the security policy', async ({ page, context }) => {
  const problems: string[] = []; page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/'); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await context.setOffline(true); await page.reload();
  await page.getByRole('button', { name: 'Make a video' }).click(); await expect(page.getByText('122 BPM')).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: 'Photos' }).click(); await page.locator('#video-photos').setInputFiles([PHOTO, 'tests/fixtures/photos/49.jpg']); await expect(page.getByText('2 of 12 added')).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click(); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make video' }).click()]);
  expect(d.suggestedFilename()).toBe('Beat Drop - Lightly.mp4'); expect(statSync(await d.path()).size).toBeGreaterThan(200_000); expect(problems).toEqual([]);
});
test('subjects are cut out within the security policy, offline once used, with nothing sent away', async ({ page, context, baseURL }) => {
  test.setTimeout(75000); const problems: string[] = [], away: string[] = []; page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && (!r.url().startsWith(baseURL!) || r.method() !== 'GET')) away.push(r.url()); });
  const cut = async () => {
    await page.getByRole('button', { name: 'Make a video' }).click(); await expect(page.getByText('122 BPM')).toBeVisible({ timeout: 15000 }); await page.getByRole('tab', { name: 'Template' }).click(); await page.getByRole('button', { name: /^3D Pop/ }).click();
    await page.getByRole('tab', { name: 'Photos' }).click(); await page.locator('#video-photos').setInputFiles(['tests/fixtures/photos/1005.jpg', PHOTO]); await expect(page.getByText('No clear subject in photo 2, so it stays whole.')).toBeVisible({ timeout: 30000 });
  };
  await page.goto('/'); await page.evaluate(async () => { await navigator.serviceWorker.ready; }); await page.reload(); await cut(); await context.setOffline(true); await page.reload(); await cut(); expect(problems).toEqual([]); expect(away).toEqual([]);
});
test('nothing is sent anywhere', async ({ page, baseURL }) => {
  const away: string[] = []; page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(baseURL!)) away.push(r.url()); if (r.method() !== 'GET') away.push(`${r.method()} ${r.url()}`); });
  await page.goto('/'); await page.locator('#photo-file').setInputFiles(PHOTO); await page.locator(ready).waitFor();
  await page.getByRole('button', { name: 'Pop', exact: true }).click(); await page.waitForTimeout(1000); expect(away).toEqual([]);
});
test('can be installed on a home screen', async ({ page, request }) => {
  await page.goto('/'); const m = await (await request.get((await page.locator('link[rel=manifest]').getAttribute('href'))!)).json();
  expect(m).toMatchObject({ name: 'Lightly', display: 'standalone' });
  for (const i of m.icons) expect((await request.get(i.src)).headers()['content-type']).toMatch(/^image\//);
  expect((await request.get((await page.locator('link[rel=apple-touch-icon]').getAttribute('href'))!)).headers()['content-type']).toBe('image/png');
});
test('what every device downloads is under 1 MB, and large parts wait until they are needed', () => {
  const files = JSON.parse(readFileSync('dist/sw.js', 'utf8').match(/FILES = (\[.*?\])/)![1]) as string[]; expect(files.length).toBeGreaterThan(5);
  expect(files.reduce((n, f) => n + statSync(`dist${f === '/' ? '/index.html' : f}`).size, 0)).toBeLessThan(1_000_000);
  expect(files.filter((f) => /heic|aac-encoder|sample|onnx|ort-|cutter/i.test(f))).toEqual([]);
});
