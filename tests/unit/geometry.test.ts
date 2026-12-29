import { expect, test } from 'vitest';
import { cropMatrix, cropSize, dragCrop, fitRect, flip, setRatio, turn } from '../../src/engine/geometry';
import { freshGeometry, type Geometry } from '../../src/model/edit';

const W = 1200, H = 800;
const at = (m: Float32Array, u: number, v: number) => [m[0] * u + m[3] * v + m[6], m[1] * u + m[4] * v + m[7]];
const corners = (g: Geometry) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => at(cropMatrix(g, W, H), u, v));
const inside = (g: Geometry) => corners(g).flat().every((x) => x >= -1e-6 && x <= 1 + 1e-6);

test('no crop maps the photo onto itself', () => {
  expect(corners(freshGeometry()).flat().map((x) => +x.toFixed(6))).toEqual([0, 0, 1, 0, 0, 1, 1, 1]);
});
test('turning left puts the top right corner at the top left', () => {
  const g = turn(freshGeometry());
  expect(at(cropMatrix(g, W, H), 0, 0).map((x) => +x.toFixed(6))).toEqual([1, 0]);
  expect(cropSize(g, W, H)).toEqual([800, 1200]);
});
test('four turns return to the start, with a crop and a flip', () => {
  for (const flipped of [false, true]) {
    const start: Geometry = { ...freshGeometry(), flip: flipped, rect: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 }, angle: 7 };
    const g = turn(turn(turn(turn(start))));
    expect(g.rot).toBe(0);
    corners(g).flat().forEach((x, i) => expect(x).toBeCloseTo(corners(start).flat()[i], 5));
  }
});
test('flipping swaps the corners of what you see, even when turned and tilted', () => {
  const g: Geometry = { ...turn(freshGeometry()), angle: 9, rect: { x: 0.2, y: 0.3, w: 0.3, h: 0.3 } };
  const [a, b] = corners(g), [fa, fb] = corners(flip(g));
  a.forEach((x, i) => expect(fb[i]).toBeCloseTo(x, 5));
  b.forEach((x, i) => expect(fa[i]).toBeCloseTo(x, 5));
});
test('a straightened crop never shows anything outside the photo', () => {
  for (const angle of [-45, -12, 0.5, 30, 45]) for (const rot of [0, 1, 2, 3] as const) for (const ratio of [null, 1, 9 / 16, 16 / 9])
    expect(inside(setRatio({ ...freshGeometry(), angle, rot }, ratio, W, H)), `${angle} ${rot} ${ratio}`).toBe(true);
});
test('straightening back to zero restores the crop', () => {
  const g = { ...freshGeometry(), angle: 20 };
  expect(fitRect(g, W, H).w).toBeLessThan(1);
  expect(fitRect({ ...g, angle: 0 }, W, H)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
});
test('a chosen ratio is exact', () => {
  const [w, h] = cropSize(setRatio(freshGeometry(), 1, W, H), W, H);
  expect([w, h]).toEqual([800, 800]);
});
test('a square crop stays square when a corner is dragged', () => {
  const [w, h] = cropSize(dragCrop(setRatio(freshGeometry(), 1, W, H), W, H, 'se', -0.2, -0.05), W, H);
  expect(Math.abs(w - h)).toBeLessThanOrEqual(1);
  expect(w).toBeLessThan(800);
});
test('a locked shape follows a corner dragged in any direction', () => {
  const start = setRatio(freshGeometry(), 1, W, H);
  for (const [dx, dy] of [[-0.3, 0], [0, -0.3], [-0.2, -0.2]]) expect(cropSize(dragCrop(start, W, H, 'se', dx, dy), W, H)[0]).toBeLessThan(720);
});
test('the crop frame cannot leave the photo or collapse', () => {
  const start = { ...freshGeometry(), rect: { x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, angle: 10 };
  for (const handle of ['move', 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const) for (const [dx, dy] of [[5, 5], [-5, -5], [0.3, -4]]) {
    const g = dragCrop(start, W, H, handle, dx, dy);
    expect(inside(g), handle).toBe(true);
    expect(Math.min(g.rect.w, g.rect.h)).toBeGreaterThan(0.03);
  }
});
test('dragging one edge leaves the opposite edge where it was', () => {
  const g = dragCrop({ ...freshGeometry(), rect: { x: 0.2, y: 0.2, w: 0.4, h: 0.4 } }, W, H, 'e', 0.1, 0.3);
  expect(g.rect.x).toBeCloseTo(0.2); expect(g.rect.w).toBeCloseTo(0.5); expect(g.rect.h).toBeCloseTo(0.4);
});
