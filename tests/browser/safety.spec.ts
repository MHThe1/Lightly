import { strToU8, zipSync } from 'fflate';
import { expect, test, type Page } from '@playwright/test';
import { alt, xmp } from '../fixtures/make';
import { look, openPhoto, tab, undo } from './app';

const OTHER = 'tests/fixtures/photos/49.jpg';
const pack = (group: string, names: string[]) => ({ name: `${group}.zip`, mimeType: 'application/zip', buffer: Buffer.from(zipSync(Object.fromEntries(names.map((n) => [`${n}.xmp`, strToU8(xmp({ Contrast2012: 20, Vibrance: n.length }, alt('Name', n) + alt('Group', group)))])))) });
const importPack = async (page: Page, group: string, names: string[]) => { await page.locator('#preset-file').setInputFiles(pack(group, names)); await page.getByRole('button', { name: 'Done' }).click(); };
const chip = (page: Page, name: string) => page.getByRole('group', { name: 'Collections' }).getByRole('button', { name, exact: true });
const pick = (page: Page, name: string) => page.locator('.look', { hasText: new RegExp(`^${name}$`) });

test('two open tabs keep each other’s presets and edits', async ({ page, context }) => {
  const other = await context.newPage(); await openPhoto(page); await openPhoto(other, OTHER);
  await importPack(page, 'Pack', ['One']); await importPack(other, 'Second', ['Two']);
  await expect(chip(page, 'Second')).toBeVisible(); // each tab hears about the other's changes
  await chip(page, 'Brilliant').click(); await pick(page, 'Crisp').click(); await chip(other, 'Brilliant').click(); await pick(other, 'Vivid').click();
  const third = await context.newPage(); await openPhoto(third); await expect(chip(third, 'Pack')).toBeVisible(); await expect(chip(third, 'Second')).toBeVisible();
  await third.getByRole('button', { name: 'Library' }).click(); await expect(third.locator('.tile')).toHaveCount(2);
});
test('one failed write does not lose anything that follows', async ({ page }) => {
  await openPhoto(page);
  await page.evaluate(() => { const put = IDBObjectStore.prototype.put; let left = 1; IDBObjectStore.prototype.put = function (...a: any) { if (left-- > 0) throw new DOMException('full', 'QuotaExceededError'); return put.apply(this, a); }; });
  await importPack(page, 'Pack', ['One']); await page.reload(); await openPhoto(page); await expect(chip(page, 'Pack')).toBeVisible();
});
test('says so when presets cannot be kept', async ({ page }) => {
  await openPhoto(page); await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await importPack(page, 'Pack', ['One']); await expect(page.getByRole('status')).toContainText('could not be kept');
});
test('an edit survives an immediate reload', async ({ page }) => {
  await openPhoto(page); await pick(page, 'Crisp').click(); await page.reload();
  await openPhoto(page); await expect(pick(page, 'Crisp')).toHaveAttribute('aria-pressed', 'true');
});
test('an edit made while the next photo loads is kept', async ({ page }) => {
  await openPhoto(page);
  await page.evaluate(() => { const real = window.createImageBitmap; (window as any).createImageBitmap = async (...a: any) => { await new Promise((r) => setTimeout(r, 1500)); return (real as any)(...a); }; });
  await page.locator('#photo-file').setInputFiles(OTHER); await expect(page.getByText('Opening…')).toHaveCSS('opacity', '1'); await pick(page, 'Crisp').click();
  await expect(page.getByRole('heading', { name: '49' })).toBeVisible(); await openPhoto(page); await expect(page.getByRole('heading', { name: '128' })).toBeVisible();
  await expect(pick(page, 'Crisp')).toHaveAttribute('aria-pressed', 'true');
});
test('cancel stops a save', async ({ page }) => {
  await openPhoto(page); let saved = 0; page.on('download', () => saved++);
  await page.evaluate(() => { const real = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { setTimeout(() => real.call(this, cb, ...a), 800); }; });
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Save photo' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForTimeout(1800); expect(saved).toBe(0); await expect(page.getByRole('dialog')).toBeVisible();
});
test('a slider moved without a mouse or key can be undone', async ({ page }) => {
  await openPhoto(page); await tab(page, 'Adjust'); const before = await look(page);
  await page.getByLabel('Contrast').evaluate((el: HTMLInputElement) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '40'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(await look(page)).not.toBe(before); await undo(page).click(); expect(await look(page)).toBe(before);
});
test('deleting a collection or a recent photo can be undone', async ({ page }) => {
  await openPhoto(page); await importPack(page, 'Pack', ['One', 'Three']);
  await chip(page, 'Pack').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Delete collection' }).click(); await expect(chip(page, 'Pack')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click(); await chip(page, 'Pack').click(); await expect(page.locator('.look')).toHaveCount(2);
  await page.getByRole('button', { name: 'Library' }).click(); await page.locator('.tile').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Remove' }).click(); await expect(page.locator('.tile')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click(); await expect(page.locator('.tile')).toHaveCount(1);
  await page.reload(); await expect(page.locator('.tile')).toHaveCount(1);
});
