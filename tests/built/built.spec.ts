import { readdirSync, statSync } from 'node:fs';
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
test('the app is under 1 MB, not counting the HEIC decoder', () => {
  const size = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !/heic|sample/i.test(f.name)).reduce((n, f) => n + statSync(`${f.parentPath}/${f.name}`).size, 0);
  expect(size).toBeLessThan(1_000_000);
});
