import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const files = readdirSync('tests/fixtures/photos');
const url = (f: string) => `data:image/jpeg;base64,${readFileSync(`tests/fixtures/photos/${f}`).toString('base64')}`;
declare global { interface Window { k: any } }

async function ready(page: Page) {
  await page.goto('/tests/browser/blank.html');
  await page.evaluate(async () => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const { Engine } = await load('/src/engine/engine.ts'), { COLLECTIONS } = await load('/src/presets/index.ts'), { fresh, resolve, applyPreset } = await load('/src/model/edit.ts');
    const engine = new Engine(document.createElement('canvas'));
    const show = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 600; c.height = 400; c.getContext('2d')!.drawImage(i, 0, 0, 600, 400); engine.setImage(c); };
    const render = (p: object | null, w: number, h: number) => engine.pixels(resolve(p ? applyPreset(fresh(), p) : fresh()), fresh().geo, w, h) as ImageData;
    Object.assign(window, { k: { COLLECTIONS, show, render } });
  });
}

for (const file of files) test(`no color preset burns out or crushes photo ${file}`, async ({ page }) => {
  await ready(page);
  const bad = await page.evaluate(async (src) => {
    const { COLLECTIONS, show, render } = window.k, out: string[] = []; await show(src);
    const ends = (p: object | null) => { const d = render(p, 240, 160).data; let hi = 0, lo = 0; for (let i = 0; i < d.length; i += 4) { if (Math.min(d[i], d[i + 1], d[i + 2]) > 253) hi++; if (Math.max(d[i], d[i + 1], d[i + 2]) < 3) lo++; } return [(hi / d.length) * 400, (lo / d.length) * 400]; };
    const [hi0, lo0] = ends(null);
    for (const c of COLLECTIONS) if (c.name !== 'Mono') for (const p of c.presets) { const [hi, lo] = ends(p); if (hi - hi0 > 3 || lo - lo0 > 8) out.push(`${p.id}: +${(hi - hi0).toFixed(1)}% white, +${(lo - lo0).toFixed(1)}% black`); }
    return out;
  }, url(file));
  expect(bad).toEqual([]);
});

/** Not a check: writes test-results/looks.png, every preset on two photos, for judging by eye. */
test('contact sheet', async ({ page }) => {
  test.skip(!process.env.SHEET, 'set SHEET=1 to draw it');
  await ready(page);
  const png = await page.evaluate(async (urls) => {
    const { COLLECTIONS, show, render } = window.k, W = 150, H = 100, pick = [[0, 5], [1, 4], [0, 3], [3, 4], [2, 1], [3, 5], [2, 1], [0, 3], [4, 0], [2, 4]];
    const sheet = document.createElement('canvas'); sheet.width = W * 11; sheet.height = (H + 14) * 20;
    const x = sheet.getContext('2d')!; x.fillStyle = '#111'; x.fillRect(0, 0, sheet.width, sheet.height); x.font = '11px sans-serif';
    for (const [n, u] of urls.entries()) { await show(u); for (const [ci, c] of COLLECTIONS.entries()) { const row = pick[ci].indexOf(n), y = (ci * 2 + row) * (H + 14); if (row < 0) continue;
      [null, ...c.presets].forEach((p: any, i) => { x.putImageData(render(p, W - 3, H), i * W, y); x.fillStyle = '#ddd'; x.fillText(p?.name ?? 'Original', i * W + 3, y + H + 11); }); } }
    return sheet.toDataURL('image/png').split(',')[1];
  }, files.map(url));
  mkdirSync('test-results', { recursive: true }); writeFileSync('test-results/looks.png', Buffer.from(png, 'base64'));
});
