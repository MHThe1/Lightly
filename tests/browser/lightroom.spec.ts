import { expect, test } from '@playwright/test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import { alt, xmp } from '../fixtures/make';
import { look, openPhoto, PHONE } from './app';

const preset = (name: string, uuid: string, contrast = 40, extra = '') => strToU8(xmp({ PresetType: 'Normal', UUID: uuid.repeat(32), Contrast2012: contrast, Saturation: -30 }, alt('Name', name) + alt('Group', 'Wedding Pack') + extra));
const LOOK = '<crs:Look><rdf:Description crs:Name="Artistic 02"/></crs:Look>';
const pack = (contrast?: number) => ({ name: 'pack.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync({ 'a/Airy.xmp': preset('Airy', 'A', contrast), 'a/Bold.xmp': preset('Bold', 'B', 60, LOOK), 'a/readme.txt': strToU8('hi') })) });
const importPack = async (page: any, contrast?: number) => { await page.locator('#preset-file').setInputFiles(pack(contrast)); await page.getByRole('button', { name: 'Done' }).click(); };

test('a Lightroom pack becomes a collection, with a plain summary', async ({ page }) => {
  await openPhoto(page); await page.locator('#preset-file').setInputFiles(pack());
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('2 presets added'); await expect(sheet).toContainText('1 uses an Adobe profile, so it will look a little different'); await expect(sheet).toContainText('readme.txt');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Wedding Pack' })).toHaveAttribute('aria-pressed', 'true');
  const before = await look(page); await page.getByRole('button', { name: 'Airy', exact: true }).click(); expect(await look(page)).not.toBe(before);
});
test('imported presets survive a reload, and importing again updates them', async ({ page }) => {
  await openPhoto(page); await importPack(page); await importPack(page, 80);
  await page.reload(); await openPhoto(page); await page.getByRole('button', { name: 'Wedding Pack' }).click();
  await expect(page.locator('.look')).toHaveCount(2);
});
test('a preset exported from Lightly imports with the same look', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.getByRole('button', { name: 'Midnight', exact: true }).click(); const original = await look(page);
  await page.getByRole('button', { name: 'Midnight', exact: true }).click({ button: 'right' });
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Export to Lightroom' }).click()]);
  expect(file.suggestedFilename()).toBe('Midnight.xmp');
  await page.locator('#preset-file').setInputFiles({ name: 'Midnight.xmp', mimeType: 'text/xml', buffer: readFileSync(await file.path()) });
  await page.getByRole('button', { name: 'Done' }).click(); await expect(page.getByRole('button', { name: 'Lightly Dark' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Midnight', exact: true }).click(); expect(await look(page)).toBe(original);
});
test('a whole collection exports as one zip on a computer', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Film', exact: true }).click({ button: 'right' });
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Export to Lightroom' }).click()]);
  expect(Object.keys(unzipSync(readFileSync(await file.path())))).toHaveLength(10);
});
test('favorites and your own presets', async ({ page }) => {
  await openPhoto(page);
  await page.getByRole('button', { name: 'Pop', exact: true }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Add to favorites' }).click();
  await page.getByRole('button', { name: 'Favorites' }).click(); await expect(page.locator('.look')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pop', exact: true }).click();
  await page.getByRole('button', { name: 'More', exact: true }).click(); await page.getByRole('menuitem', { name: 'Save as preset' }).click();
  await page.getByLabel('Preset name').fill('Mine'); await page.getByRole('button', { name: 'Save preset' }).click();
  await expect(page.getByRole('button', { name: 'My presets' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Mine', exact: true }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'My presets' })).toHaveCount(0);
});
test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  test('a collection exports as separate files', async ({ page }) => {
    await openPhoto(page); const names: string[] = []; page.on('download', (d) => names.push(d.suggestedFilename()));
    await page.getByRole('button', { name: 'Mono', exact: true }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Export to Lightroom' }).click();
    await expect.poll(() => names.length, { timeout: 10_000 }).toBe(10); expect(names).toContain('Noir.xmp');
  });
});
