import { expect, test } from 'vitest';
import { curveLut, fadeCurve, STRAIGHT, toneLut } from '../../src/model/curve';
import { DEFAULTS } from '../../src/model/settings';

test('the default curve changes nothing', () => {
  expect([...curveLut(STRAIGHT)]).toEqual(Array.from({ length: 256 }, (_, i) => i));
});
test('end points set the darkest and lightest output', () => {
  const lut = curveLut([[0, 20], [255, 235]]);
  expect([lut[0], lut[255]]).toEqual([20, 235]);
});
test('a rising curve never dips', () => {
  const lut = curveLut([[0, 0], [64, 40], [192, 215], [255, 255]]);
  for (let i = 1; i < 256; i++) expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1]);
  expect(lut[64]).toBe(40);
});
test('input beyond the end points stays flat', () => {
  const lut = curveLut([[30, 0], [220, 255]]);
  expect([lut[0], lut[30], lut[220], lut[255]]).toEqual([0, 0, 255, 255]);
});
test('a curve at half strength is halfway to straight', () => {
  expect(fadeCurve([[0, 0], [64, 40], [255, 255]], 0.5)).toEqual([[0, 0], [64, 52], [255, 255]]);
});
test('a levels-style curve at zero strength changes nothing', () => {
  expect([...curveLut(fadeCurve([[30, 0], [220, 255]], 0))]).toEqual([...curveLut(STRAIGHT)]);
});
test('parametric shadows move dark tones, not bright ones', () => {
  const lut = toneLut({ ...DEFAULTS, parametric: { ...DEFAULTS.parametric, shadows: 60 } });
  expect(lut[30 * 4]).toBeGreaterThan(33);
  expect(Math.abs(lut[230 * 4] - 230)).toBeLessThanOrEqual(1);
});
