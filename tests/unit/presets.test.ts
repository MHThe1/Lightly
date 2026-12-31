import { expect, test } from 'vitest';
import { readXmp, writeXmp } from '../../src/lightroom/xmp';
import { COLLECTIONS } from '../../src/presets';
import { DEFAULTS, RANGES, SCALARS } from '../../src/model/settings';

const all = COLLECTIONS.flatMap((c) => c.presets);
test('ten collections of ten', () => expect(COLLECTIONS.map((c) => [c.name, c.presets.length])).toEqual(
  ['Brilliant', 'Street', 'Luxe', 'Aesthetic', 'Dark', 'Film', 'Cinema', 'Golden', 'Travel', 'Mono'].map((n) => [n, 10])));
test('names, ids and settings are all different', () => {
  for (const key of ['name', 'id'] as const) expect(new Set(all.map((p) => p[key])).size).toBe(100);
  expect(new Set(all.map((p) => JSON.stringify(p.settings))).size).toBe(100);
});
test('only settings that Lightroom has, inside their ranges', () => {
  for (const p of all) {
    expect(p.settings).not.toHaveProperty('brightness'); expect(p.settings).not.toHaveProperty('fade');
    for (const k of SCALARS) { const v = p.settings[k]; if (v !== undefined) { expect(v, `${p.id} ${k}`).toBeGreaterThanOrEqual(RANGES[k][0]); expect(v, `${p.id} ${k}`).toBeLessThanOrEqual(RANGES[k][1]); } }
  }
});
test('all 100 come back unchanged from a Lightroom file', () => {
  for (const p of all) expect({ ...DEFAULTS, ...readXmp(writeXmp(p)).preset.settings }, p.id).toEqual({ ...DEFAULTS, ...p.settings });
});
