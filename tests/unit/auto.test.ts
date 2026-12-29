import { expect, test } from 'vitest';
import { autoSettings } from '../../src/model/auto';

const picture = (at: (i: number) => number) => { const d = new Uint8ClampedArray(120 * 80 * 4); for (let i = 0; i < d.length / 4; i++) d.set([at(i), at(i), at(i), 255], i * 4); return { data: d, width: 120, height: 80 } as ImageData; };
test('brightens a dark photo', () => expect(autoSettings(picture((i) => 20 + (i % 40))).exposure).toBeGreaterThan(0.3));
test('darkens a photo that is too bright', () => expect(autoSettings(picture((i) => 200 + (i % 55))).exposure).toBeLessThan(-0.1));
test('leaves a balanced photo close to where it was', () => expect(Math.abs(autoSettings(picture((i) => i % 256)).exposure!)).toBeLessThanOrEqual(0.3));
test('copes with solid black and solid white', () => { for (const v of [0, 255]) for (const x of Object.values(autoSettings(picture(() => v)))) expect(Number.isFinite(x)).toBe(true); });
