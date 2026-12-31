import { expect, test } from 'vitest';
import { wordHeight } from '../../src/video/effects';
import { blur, combine, fillHole, grow, judge, refine, resize, tidy, type Mask } from '../../src/video/mask';
import { HEIGHT } from '../../src/video/place';
import { cutsOut, TEMPLATES } from '../../src/video/templates';
import { shareWords } from '../../src/video/timeline';

const W = 60, H = 80, box = (l: number, t: number, r: number, b: number, v = 1): Mask => Float32Array.from({ length: W * H }, (_, i) => (i % W >= l && i % W < r && i / W >= t && Math.floor(i / W) < b ? v : 0));
const add = (a: Mask, b: Mask) => a.map((v, i) => Math.max(v, b[i])), at = (m: Mask, x: number, y: number) => m[y * W + x];

test('resizing and blurring keep a mask in place and its amount the same', () => {
  const m = box(20, 20, 40, 60), sum = (a: Mask) => a.reduce((x, y) => x + y, 0) / a.length; expect(sum(resize(m, W, H, 120, 160))).toBeCloseTo(sum(m), 2); expect(sum(blur(m, W, H, 4))).toBeCloseTo(sum(m), 2);
  expect([...blur(new Float32Array(W * H).fill(1), W, H, 5)].every((v) => Math.abs(v - 1) < 1e-5)).toBe(true);
});
test('growing adds a border all around', () => { const g = grow(box(20, 20, 40, 60), W, H, 3); expect(at(g, 30, 40)).toBe(1); expect(at(g, 18, 40)).toBeGreaterThan(0.8); expect(at(g, 10, 40)).toBe(0); });
test('the people model counts only where the other model sees the same subject', () => {
  const head = box(25, 10, 35, 20), body = box(15, 10, 45, 80), car = box(5, 40, 55, 70);
  expect(at(combine(head, body), 20, 60)).toBe(1); expect(combine(car, head)).toEqual(car); expect(combine(new Float32Array(W * H), body)).toEqual(new Float32Array(W * H));
});
test('a soft edge moves onto the edge in the photo', () => {
  const light = box(20, 0, W, H, 0.9), rough = blur(box(23, 0, W, H), W, H, 4), m = refine(light, rough, W, H, 6); expect(at(m, 22, 40)).toBeGreaterThan(at(rough, 22, 40)); expect(at(m, 17, 40)).toBeLessThan(0.2); expect(at(m, 40, 40)).toBeGreaterThan(0.95);
});
test('specks go and second subjects stay', () => { const m = tidy(add(add(box(5, 10, 25, 60), box(35, 10, 55, 60)), box(30, 70, 32, 72)), W); expect([at(m, 10, 30), at(m, 40, 30), at(m, 30, 70)]).toEqual([1, 1, 0]); });
test('knows where a subject is and which sides cut it off', () => {
  expect(judge(box(15, 20, 45, 80), W, H)).toEqual({ box: [0.25, 0.25, 0.75, 1], touches: { left: false, top: false, right: false, bottom: true } });
  for (const none of [box(0, 0, 0, 0), box(30, 30, 34, 34), box(0, 0, W, H), box(10, 10, 50, 70, 0.5)]) expect(judge(none, W, H)).toBeNull();
});
test('the hole behind a subject takes the colors around it', () => {
  const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) d.set([i / W < 40 ? 200 : 40, 100, 50, 255], i * 4); const hole = box(20, 20, 40, 60); hole.forEach((v, i) => { if (v) d.set([0, 255, 0, 255], i * 4); }); fillHole(d, hole, W, H);
  const px = (x: number, y: number) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 3)]; expect(px(30, 25)[1]).toBeCloseTo(100, -1); expect(px(30, 25)[0]).toBeGreaterThan(px(30, 55)[0] + 60); expect(px(5, 5)).toEqual([200, 100, 50]);
});
test('words are partly covered but every letter shows, or there is no place for them', () => {
  const head = (px: number, py: number) => (px > 400 && px < 680 && py > 600 ? 1 : 0), y = wordHeight(head, 1000, 380)!; expect(y + 190).toBeGreaterThan(600); expect(y - 190).toBeLessThan(600); expect((y + 190 - 600) / 380).toBeLessThan(0.66);
  expect(wordHeight(() => 1, 1000, 380)).toBeNull(); expect(y).toBeLessThan(HEIGHT / 2);
});
test('words are shared out over the shots that show them', () => {
  expect(shareWords('one two', 4)).toEqual(['one', 'two', 'one', 'two']); expect(shareWords(' a b  c d e f ', 3)).toEqual(['a b', 'c d', 'e f']); expect(shareWords('', 3)).toEqual([]);
  const t = TEMPLATES.find((x) => x.words)!; expect(shareWords(t.words!, t.shots.filter((s) => s.fx === 'word').length).join(' ')).toBe(t.words);
});
test('cut-out templates bring what their effects need', () => {
  const all = TEMPLATES.filter(cutsOut); expect(all.length).toBeGreaterThanOrEqual(5);
  for (const t of all) { expect(!!t.words, t.name).toBe(t.shots.some((s) => s.fx === 'word')); if (t.shots.some((s) => s.fx === 'pop')) expect(t.colors!.length).toBeGreaterThan(2); expect(t.shots[0].enter).toBe('cut'); }
});
