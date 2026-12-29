import type { Locator, Page } from '@playwright/test';

export const PHONE = { width: 390, height: 844 };
const PHOTO = 'tests/fixtures/photos/128.jpg';

export async function openPhoto(page: Page, file = PHOTO) {
  if (page.url() === 'about:blank') await page.goto('/');
  await page.locator('#photo-file').setInputFiles(file);
  await page.locator('.photo[data-ready="true"]').waitFor();
}
/** What the photo looks like right now. */
export async function look(page: Page): Promise<string> {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return page.evaluate(() => (window as any).lightly.picture());
}
export const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();
export async function drag(page: Page, target: Locator, dx: number, dy: number, from = { x: 0.5, y: 0.5 }) {
  await target.scrollIntoViewIfNeeded(); const b = (await target.boundingBox())!, x = b.x + b.width * from.x, y = b.y + b.height * from.y;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 }); await page.mouse.move(x + dx, y + dy, { steps: 3 }); await page.mouse.up();
}
export const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true });
