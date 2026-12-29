import { expect, test } from 'vitest';
import { DEFAULTS, SCALARS, RANGES } from '../../src/model/settings';

test('every scalar default lies inside its range', () => {
  for (const key of SCALARS) {
    const [min, max] = RANGES[key];
    expect(DEFAULTS[key], key).toBeGreaterThanOrEqual(min);
    expect(DEFAULTS[key], key).toBeLessThanOrEqual(max);
  }
});

test('ranges match Lightroom', () => {
  expect(RANGES.exposure.slice(0, 2)).toEqual([-5, 5]);
  expect(RANGES.sharpen.slice(0, 2)).toEqual([0, 150]);
  expect(RANGES.contrast.slice(0, 2)).toEqual([-100, 100]);
});
