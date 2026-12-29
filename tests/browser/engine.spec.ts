import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/blank.html');
  await page.evaluate(async () => {
    const load = (p: string) => import(/* @vite-ignore */ p);
    const { Engine } = await load('/src/engine/engine.ts');
    const { DEFAULTS, RANGES, SCALARS } = await load('/src/model/settings.ts');
    const { freshGeometry } = await load('/src/model/edit.ts');
    const canvas = (w: number, h: number, colour: (x: number, y: number) => number[]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const d = new ImageData(w, h);
      for (let i = 0; i < w * h; i++) d.data.set([...colour(i % w, Math.floor(i / w)), 255], i * 4);
      c.getContext('2d')!.putImageData(d, 0, 0); return c;
    };
    const noisy = canvas(96, 64, (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = n - Math.floor(n); return [x * 2 + r * 50, y * 3 + r * 40, 190 - x + (1 - r) * 40].map(Math.round); });
    const engine = new Engine(document.createElement('canvas'));
    const render = (src: HTMLCanvasElement, s: object, g: object = {}) => { engine.setImage(src); return engine.pixels({ ...DEFAULTS, ...s }, { ...freshGeometry(), ...g }, src.width, src.height).data as Uint8ClampedArray; };
    Object.assign(window, { t: { canvas, noisy, engine, render, DEFAULTS, RANGES, SCALARS, freshGeometry } });
  });
});
declare global { interface Window { t: any } }

test('no edits means no change', async ({ page }) => {
  const worst = await page.evaluate(() => { const { noisy, render } = window.t, src = noisy.getContext('2d').getImageData(0, 0, 96, 64).data, out = render(noisy, {}); return Math.max(...src.map((v: number, i: number) => Math.abs(v - out[i]))); });
  expect(worst).toBeLessThanOrEqual(1);
});
test('one stop doubles the light', async ({ page }) => {
  const [r] = await page.evaluate(() => { const { canvas, render } = window.t, v = Math.round(255 * 0.2 ** (1 / 2.2)); return [...render(canvas(32, 32, () => [v, v, v]), { exposure: 1 })]; });
  expect(Math.abs((r / 255) ** 2.2 - 0.4)).toBeLessThan(0.012);
});
test('black and white has no colour', async ({ page }) => {
  const spread = await page.evaluate(() => { const { noisy, render } = window.t, d = render(noisy, { mono: 1, gray: [40, 0, 0, -30, 0, 60, 0, 0] }); let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, Math.abs(d[i] - d[i + 1]), Math.abs(d[i] - d[i + 2])); return m; });
  expect(spread).toBeLessThanOrEqual(1);
});
test('every slider does something at both ends, and never gives a blank picture', async ({ page }) => {
  const bad = await page.evaluate(() => {
    const { noisy, render, RANGES, SCALARS } = window.t, out: string[] = [];
    const needs: Record<string, object> = { grainSize: { grain: 60 }, grainRough: { grain: 60 }, vignetteMid: { vignette: -60 }, vignetteFeather: { vignette: -60 }, sharpenRadius: { sharpen: 80 } };
    for (const key of SCALARS) for (const v of RANGES[key].slice(0, 2)) {
      if (v === RANGES[key][3]) continue;
      const base = render(noisy, needs[key] ?? {}), d = render(noisy, { ...needs[key], [key]: v });
      let diff = 0, sum = 0; for (let i = 0; i < d.length; i++) if (i % 4 < 3) { diff += Math.abs(d[i] - base[i]); sum += d[i]; }
      const mean = sum / (d.length * 0.75); if (diff / d.length < 0.15 || mean < 3 || mean > 252) out.push(`${key} ${v}: change ${(diff / d.length).toFixed(2)}, mean ${mean.toFixed(0)}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});
test('mixer, wheels and curves reach the picture', async ({ page }) => {
  const [blue, warm, dark] = await page.evaluate(() => {
    const { canvas, render, DEFAULTS } = window.t, px = (rgb: number[], s: object) => [...render(canvas(16, 16, () => rgb), s).slice(0, 3)];
    const wheel = { h: 30, s: 60, l: 0 };
    return [px([60, 90, 200], { lum: [0, 0, 0, 0, 0, -60, 0, 0] }), px([90, 90, 90], { grade: { ...DEFAULTS.grade, global: wheel } }), px([128, 128, 128], { curves: { ...DEFAULTS.curves, all: [[0, 0], [128, 90], [255, 255]] } })];
  });
  expect(blue[2]).toBeLessThan(180);
  expect(warm[0] - warm[2]).toBeGreaterThan(15);
  expect(Math.abs(dark[0] - 90)).toBeLessThanOrEqual(1);
});
test('turning the picture left moves its right side to the top', async ({ page }) => {
  const [top, bottom] = await page.evaluate(() => {
    const { canvas, engine, DEFAULTS, freshGeometry } = window.t; engine.setImage(canvas(40, 20, (x: number) => (x < 20 ? [200, 0, 0] : [0, 0, 200])));
    const d = engine.pixels(DEFAULTS, { ...freshGeometry(), rot: 1 }, 20, 40).data; return [[...d.slice(0, 3)], [...d.slice(-4, -1)]];
  });
  expect(top[2]).toBeGreaterThan(150); expect(bottom[0]).toBeGreaterThan(150);
});
test('the picture comes back after the graphics chip resets', async ({ page }) => {
  const same = await page.evaluate(async () => {
    const { noisy, engine, render, DEFAULTS, freshGeometry } = window.t, before = render(noisy, { contrast: 30 });
    const ext = engine.gl.getExtension('WEBGL_lose_context'), back = new Promise((r) => { engine.onRestore = r; });
    ext.loseContext(); await new Promise((r) => setTimeout(r, 50)); ext.restoreContext(); await back;
    const after = engine.pixels({ ...DEFAULTS, contrast: 30 }, freshGeometry(), 96, 64).data;
    return before.every((v: number, i: number) => v === after[i]);
  });
  expect(same).toBe(true);
});
