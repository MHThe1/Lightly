import { expect, test } from '@playwright/test';
import { drag, look, openPhoto, PHONE, tab, undo } from './app';

test('starts with one clear thing to do, and opens a photo', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open photo' })).toBeVisible();
  await openPhoto(page);
  await expect(page.getByRole('heading', { name: '128' })).toBeVisible();
});
test('press and hold shows the original', async ({ page }) => {
  await openPhoto(page);
  const original = await look(page);
  await page.getByRole('button', { name: 'Vivid', exact: true }).click();
  await page.mouse.move(400, 450);
  const edited = await look(page); expect(edited).not.toBe(original);
  await page.mouse.down(); await expect(page.getByText('Original', { exact: true })).toBeVisible();
  expect(await look(page)).toBe(original);
  await page.mouse.up(); expect(await look(page)).toBe(edited);
});
test('one slider drag is one undo step', async ({ page }) => {
  await openPhoto(page); await tab(page, 'Adjust');
  const slider = page.getByLabel('Exposure', { exact: true });
  await drag(page, slider, 60, 0);
  expect(Number(await slider.inputValue())).toBeGreaterThan(0.5);
  await undo(page).click();
  expect(Number(await slider.inputValue())).toBe(0);
  await expect(undo(page)).toBeDisabled();
});
test('double click resets a slider', async ({ page }) => {
  await openPhoto(page); await tab(page, 'Adjust');
  const slider = page.getByLabel('Contrast', { exact: true }); await drag(page, slider, 50, 0);
  await page.getByText('Contrast', { exact: true }).dblclick();
  expect(Number(await slider.inputValue())).toBe(0);
});
test('double click zooms in, and dragging moves the photo', async ({ page }) => {
  await openPhoto(page);
  const stage = page.locator('.stage'), shot = () => stage.screenshot();
  const whole = await shot(); await stage.dblclick({ position: { x: 500, y: 400 } }); await page.waitForTimeout(200);
  const near = await shot(); expect(near.equals(whole)).toBe(false);
  await drag(page, stage, -150, -40); await page.waitForTimeout(100); expect((await shot()).equals(near)).toBe(false);
  await stage.dblclick({ position: { x: 500, y: 400 } }); await expect(stage).toHaveAttribute('data-zoom', '1');
});
test('the panel sits beside the photo on a computer', async ({ page }) => {
  await openPhoto(page);
  const photo = (await page.locator('.stage').boundingBox())!, panel = (await page.locator('.side').boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(photo.x + photo.width);
});
test('saves a JPEG', async ({ page }) => {
  await openPhoto(page); await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('radio', { name: 'Social' }).check({ force: true }); await expect(page.getByText('1080 × 720')).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save photo' }).click()]);
  expect(file.suggestedFilename()).toBe('128 - Lightly.jpg');
});
test('a file that is not a photo gives a clear message', async ({ page }) => {
  await page.goto('/'); await page.locator('#photo-file').setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('hello') });
  await expect(page.getByText('This file could not be opened as a photo')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  test('every control in the panel fits and is big enough for a thumb', async ({ page }) => {
    await openPhoto(page); await tab(page, 'Adjust');
    for (const name of ['Curve', 'Mixer', 'Grading']) {
      await page.getByRole('button', { name, exact: true }).click();
      const [room, needs] = await page.locator('.part').evaluate((e) => [e.clientHeight, e.scrollHeight]); expect(needs, name).toBeLessThanOrEqual(room);
      for (const b of await page.locator('.part .swatches button').all()) { const r = (await b.boundingBox())!; expect(Math.min(r.height, r.width + 3), name).toBeGreaterThanOrEqual(44); }
    }
  });
  test('a save that outlasts the tap asks for a second one', async ({ page }) => {
    await page.addInitScript(() => {
      let n = 0; Object.defineProperty(navigator, 'userActivation', { value: { get isActive() { return n > 0; } } });
      navigator.canShare = () => true; navigator.share = async () => { if (!n++) throw new DOMException('', 'NotAllowedError'); };
    });
    await openPhoto(page); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Save photo' }).click();
    await page.getByRole('button', { name: 'Share photo' }).click(); await expect(page.getByRole('status')).toHaveText('Saved');
  });
  test('nothing scrolls sideways and the dial works by keyboard', async ({ page }) => {
    await openPhoto(page);
    for (const name of ['Presets', 'Adjust', 'Crop']) { await tab(page, name); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); }
    await tab(page, 'Adjust'); const dial = page.getByRole('slider', { name: 'Exposure' });
    await dial.press('ArrowRight'); await expect(dial).toHaveAttribute('aria-valuenow', '0.05');
    await page.getByRole('button', { name: /^Contrast/ }).click(); await page.getByRole('slider', { name: 'Contrast' }).press('ArrowLeft');
    await expect(page.getByRole('slider', { name: 'Contrast' })).toHaveAttribute('aria-valuenow', '-1');
  });
});
