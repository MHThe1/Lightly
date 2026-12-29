import { expect, test } from '@playwright/test';
import { look, openPhoto, tab } from './app';

const back = (page: any) => page.getByRole('button', { name: 'Library' }).click();

test('reopening the same photo restores its edit', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Crisp', exact: true }).click(); const edited = await look(page);
  await back(page); await expect(page.locator('.tile')).toHaveCount(1); await page.reload();
  await expect(page.locator('.tile img')).toBeVisible();
  await openPhoto(page); expect(await look(page)).toBe(edited);
});
test('continuing an old edit asks for the original, and notices a different photo', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Crisp', exact: true }).click(); await back(page); await expect(page.locator('.tile')).toHaveCount(1); await page.reload();
  let chooser = page.waitForEvent('filechooser'); await page.locator('.tile').click(); await (await chooser).setFiles('tests/fixtures/photos/49.jpg');
  await expect(page.getByText('That is a different photo')).toBeVisible(); await expect(page.locator('.tile')).toHaveCount(1);
  chooser = page.waitForEvent('filechooser'); await page.locator('.tile').click(); await (await chooser).setFiles('tests/fixtures/photos/128.jpg');
  await expect(page.getByRole('button', { name: 'Crisp', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('the original is never stored', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Crisp', exact: true }).click(); await back(page); await expect(page.locator('.tile')).toHaveCount(1);
  const bytes = await page.evaluate(async () => ((await navigator.storage.estimate()) as any).usageDetails);
  expect(bytes?.indexedDB ?? 0).toBeLessThan(250_000);
});
test('works when the browser refuses storage', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await openPhoto(page); await page.getByRole('button', { name: 'Crisp', exact: true }).click(); await page.getByRole('button', { name: 'Save', exact: true }).click();
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save photo' }).click()]);
  await back(page); await expect(page.locator('.tile')).toHaveCount(1); expect(errors).toEqual([]);
});
test('copied edits paste onto another photo without the crop', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Vivid', exact: true }).click(); await tab(page, 'Crop'); await page.getByRole('button', { name: '1:1' }).click();
  const menu = async (item: string) => { await page.getByRole('button', { name: 'More', exact: true }).click(); await page.getByRole('menuitem', { name: item }).click(); };
  await menu('Copy edits'); await openPhoto(page, 'tests/fixtures/photos/49.jpg'); await expect(page.getByRole('heading', { name: '49' })).toBeVisible(); await menu('Paste edits');
  await tab(page, 'Presets'); await expect(page.getByRole('button', { name: 'Vivid', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.getByText('1800 × 1200')).toBeVisible();
});
test('a recent photo can be removed', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Crisp', exact: true }).click(); await back(page);
  await page.locator('.tile').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Remove' }).click(); await expect(page.locator('.tile')).toHaveCount(0);
});
