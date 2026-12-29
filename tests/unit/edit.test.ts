import { expect, test } from 'vitest';
import { applyPreset, fresh, History, resolve, setPart, setScalar } from '../../src/model/edit';
import { DEFAULTS } from '../../src/model/settings';

const withPreset = (settings: object, strength = 100) => ({ ...applyPreset(fresh(), { id: 'x', settings }), strength });

test('a fresh edit resolves to the defaults', () => expect(resolve(fresh())).toEqual(DEFAULTS));
test('strength scales a preset value', () => expect(resolve(withPreset({ contrast: 40 }, 50)).contrast).toBe(20));
test('own changes sit on top of the preset and survive a strength change', () => {
  const e = setScalar(withPreset({ contrast: 40 }, 50), 'contrast', 30);
  expect(resolve(e).contrast).toBe(30);
  expect(resolve({ ...e, strength: 100 }).contrast).toBe(50);
});
test('strength fades from the default, not from zero', () => expect(resolve(withPreset({ grainSize: 75 }, 50)).grainSize).toBe(50));
test('values stay inside their range', () => expect(resolve(setScalar(withPreset({ contrast: 90 }, 0), 'contrast', 80)).contrast).toBe(80));
test('results are clamped', () => {
  const e = setScalar(withPreset({ contrast: 90 }, 0), 'contrast', 80);
  expect(resolve({ ...e, strength: 100 }).contrast).toBe(100);
});
test('strength fades curves', () => {
  const curves = { ...DEFAULTS.curves, all: [[0, 0], [64, 40], [255, 255]] };
  expect(resolve(withPreset({ curves }, 50)).curves.all).toContainEqual([64, 52]);
});
test('a curve you have touched ignores strength', () => {
  const curves = { ...DEFAULTS.curves, all: [[0, 0], [100, 120], [255, 255]] as [number, number][] };
  const e = setPart(withPreset({ curves: { ...DEFAULTS.curves, all: [[0, 0], [64, 40], [255, 255]] } }, 50), 'curves', curves);
  expect(resolve(e).curves.all).toEqual(curves.all);
});
test('strength fades mixer and wheel amounts but keeps the wheel hue', () => {
  const grade = { ...DEFAULTS.grade, shadow: { h: 220, s: 40, l: -10 } };
  const s = resolve(withPreset({ grade, hue: [10, 0, 0, 0, 0, 0, 0, 0] }, 50));
  expect(s.grade.shadow).toEqual({ h: 220, s: 20, l: -5 });
  expect(s.hue[0]).toBe(5);
});
test('choosing a preset keeps the crop and drops earlier slider changes', () => {
  const e = { ...setScalar(fresh(), 'exposure', 1), geo: { ...fresh().geo, rot: 1 as const } };
  const p = applyPreset(e, { id: 'y', settings: { contrast: 10 } });
  expect([p.geo.rot, resolve(p).exposure, resolve(p).contrast]).toEqual([1, 0, 10]);
});
test('undo and redo walk through the edits, and a new edit clears redo', () => {
  const a = fresh(), b = setScalar(a, 'contrast', 10), c = setScalar(a, 'contrast', 20);
  const h = new History(a);
  h.push(b);
  expect(h.undo()).toEqual(a);
  expect(h.redo()).toEqual(b);
  h.undo(); h.push(c);
  expect(h.redo()).toBeNull();
  expect(h.undo()).toEqual(a);
  expect(h.undo()).toBeNull();
});
test('pushing an identical edit adds no step', () => {
  const h = new History(fresh()); h.push(fresh());
  expect(h.canUndo).toBe(false);
});
