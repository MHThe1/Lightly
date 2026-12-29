import { expect, test } from '@playwright/test';
import { drag, look, openPhoto, tab, undo } from './app';

test.beforeEach(async ({ page }) => { await openPhoto(page); });
const section = (page: any, name: string) => page.locator('summary', { hasText: new RegExp(`^${name}$`) });

test('auto changes the photo in one step', async ({ page }) => {
  await tab(page, 'Adjust'); const before = await look(page);
  await page.getByRole('button', { name: 'Auto' }).click(); expect(await look(page)).not.toBe(before);
  await undo(page).click(); expect(await look(page)).toBe(before);
});
test('curve points can be added, moved, removed and undone', async ({ page }) => {
  await tab(page, 'Adjust'); await section(page, 'Curve').click();
  const curve = page.locator('.curve'), points = page.locator('.curve button'), before = await look(page);
  await expect(points).toHaveCount(2);
  await drag(page, curve, 0, -30); await expect(points).toHaveCount(3); expect(await look(page)).not.toBe(before);
  const added = points.nth(1), label = await added.getAttribute('aria-label');
  await added.press('ArrowUp'); await expect(added).not.toHaveAttribute('aria-label', label!);
  await added.press('Delete'); await expect(points).toHaveCount(2);
  await undo(page).click(); await expect(points).toHaveCount(3);
  await drag(page, points.nth(1), 0, -400); await expect(points).toHaveCount(2);
});
test('the mixer changes one color, and becomes the black and white mix', async ({ page }) => {
  await tab(page, 'Adjust'); await section(page, 'Mixer').click(); const before = await look(page);
  await page.getByRole('button', { name: 'Green', exact: true }).click(); await drag(page, page.getByLabel('Hue', { exact: true }), 60, 0);
  const green = await look(page); expect(green).not.toBe(before);
  await page.getByRole('button', { name: 'Black & white' }).click(); expect(await look(page)).not.toBe(green);
  await expect(page.getByLabel('Brightness of green')).toBeVisible();
});
test('grading wheels, with the rest behind More', async ({ page }) => {
  await tab(page, 'Adjust'); await section(page, 'Grading').click(); const before = await look(page);
  await drag(page, page.getByRole('group', { name: 'Shadows color' }), 25, 10); expect(await look(page)).not.toBe(before);
  await expect(page.getByLabel('Balance')).toHaveCount(0);
  await page.getByRole('button', { name: 'More', exact: true }).last().click(); await expect(page.getByLabel('Balance')).toBeVisible();
});
test('extra sliders appear only when they matter', async ({ page }) => {
  await tab(page, 'Adjust'); await section(page, 'Effects').click();
  await expect(page.getByLabel('Grain size')).toHaveCount(0);
  await drag(page, page.getByLabel('Grain', { exact: true }), 90, 0, { x: 0.05, y: 0.5 }); await expect(page.getByLabel('Grain size')).toBeVisible();
});
test('a square crop stays square, and the frame stays on the photo', async ({ page }) => {
  await tab(page, 'Crop'); await page.getByRole('button', { name: '1:1' }).click();
  const frame = page.locator('.crop'), photo = (await page.locator('.photo').boundingBox())!;
  await drag(page, page.locator('.crop [data-handle=se]'), -120, -20);
  let b = (await frame.boundingBox())!; expect(Math.abs(b.width - b.height)).toBeLessThan(3); expect(b.width).toBeLessThan(photo.height - 50);
  await drag(page, frame, 2000, 2000); b = (await frame.boundingBox())!;
  expect(b.x + b.width).toBeLessThanOrEqual(photo.x + photo.width + 2); expect(b.y + b.height).toBeLessThanOrEqual(photo.y + photo.height + 2);
});
test('straighten, rotate, flip and reset', async ({ page }) => {
  await tab(page, 'Crop'); const before = await look(page), dial = page.getByRole('slider', { name: 'Straighten' });
  await dial.press('ArrowRight'); await expect(dial).toHaveAttribute('aria-valuenow', '0.5');
  await page.getByRole('button', { name: 'Rotate' }).click(); await page.getByRole('button', { name: 'Flip' }).click(); expect(await look(page)).not.toBe(before);
  await page.getByRole('button', { name: 'Reset' }).click(); expect(await look(page)).toBe(before);
});
