import { expect, test } from 'vitest';
import { COLLECTIONS } from '../../src/presets';
import type { Beats } from '../../src/video/beats';
import { focusOf } from '../../src/video/draw';
import { countBeats, shoppingList, slots, TEMPLATES } from '../../src/video/templates';
import { beatsNeeded, beatTime, chooseStart, fit, lastStart, makeTimeline, ranked, stride } from '../../src/video/timeline';

const song = (bpm: number, energy = 0.5, n = 200): Beats => ({ bpm, energy, beats: Array.from({ length: n }, (_, i) => 0.3 + (i * 60) / bpm), first: 0, levels: Array(n).fill(1), steady: true, duration: 0.3 + (n * 60) / bpm });

test('every template wears a preset that exists and has a name of its own', () => {
  const ids = new Set(COLLECTIONS.flatMap((c) => c.presets).map((p) => p.id));
  for (const t of TEMPLATES) expect(ids.has(t.look), t.look).toBe(true);
  for (const k of ['id', 'name'] as const) expect(new Set(TEMPLATES.map((t) => t[k])).size).toBe(TEMPLATES.length);
  for (const t of TEMPLATES) for (const s of t.shots) expect(s.needs.length, t.name).toBe(s.layout === 'split' ? 2 : 1);
});
test('every cut is on a beat, one after another, at any tempo', () => {
  for (const t of TEMPLATES) for (const bpm of [70, 90, 122, 140, 175]) {
    const b = song(bpm), at = chooseStart(t, b), line = makeTimeline(t, b, at), step = (60 / bpm) * Math.min(1, stride(t, b));
    line.cuts.forEach((c, i) => { const beats = c.from / step; expect(Math.abs(beats - Math.round(beats)), `${t.name} ${bpm}`).toBeLessThan(1e-6); if (i) expect(c.from).toBe(line.cuts[i - 1].to); expect(c.to).toBeGreaterThan(c.from); });
    expect(line.cuts.flatMap((c) => c.slots)).toEqual(slots(t).map((_, i) => i)); expect(line.length).toBeCloseTo((beatsNeeded(t, b) * 60) / bpm); expect(line.length).toBeGreaterThan(5); expect(line.length).toBeLessThan(30);
    expect(line.start + line.length).toBeLessThanOrEqual(b.duration + 1e-6);
  }
});
test('a nudge moves the cuts but not the music or the length', () => {
  const a = makeTimeline(TEMPLATES[0], song(120), 8), b = makeTimeline(TEMPLATES[0], song(120), 8, 0.05);
  expect(b.start).toBe(a.start); expect(b.length).toBe(a.length); expect(b.cuts[0].from).toBe(0); expect(b.cuts[3].from - a.cuts[3].from).toBeCloseTo(0.05);
});
test('a song shorter than the template still gives a whole video', () => {
  const b = song(120, 0.5, 6), t = TEMPLATES[0], line = makeTimeline(t, b, chooseStart(t, b));
  expect(lastStart(t, b)).toBe(0); expect(line.cuts).toHaveLength(t.shots.length); expect(Number.isFinite(line.length)).toBe(true); expect(beatTime(b, 7.5)).toBeCloseTo(0.3 + 7.5 / 2);
});
test('fast songs suggest fast templates and slow songs slow ones', () => {
  expect(ranked(TEMPLATES, song(140, 0.9))[0].energy).toBeGreaterThan(0.7); expect(ranked(TEMPLATES, song(75, 0.2))[0].id).toBe('slow-burn');
  for (const t of TEMPLATES) expect(fit(t, song(100))).toBeLessThanOrEqual(1);
});
test('says which photos a template needs', () => {
  expect(shoppingList(TEMPLATES.find((t) => t.id === 'slow-burn')!)).toBe('2 wide shots, 2 portraits, 1 close-up and 1 detail');
  expect(shoppingList(TEMPLATES.find((t) => t.id === 'photo-dump')!)).toBe('10 photos of anything'); expect(countBeats(TEMPLATES[0])).toBe(16);
});
test('focus follows the subject, and picks one of two', () => {
  const n = 48, picture = (...spots: number[]) => { const d = new Uint8ClampedArray(n * n * 4); for (const s of spots) for (let y = 20; y < 30; y++) for (let x = s; x < s + 8; x++) d.fill((x + y) % 2 ? 255 : 0, (y * n + x) * 4, (y * n + x) * 4 + 3); return d; };
  expect(focusOf(picture(36), n)[0]).toBeCloseTo(40 / 48, 1); const two = focusOf(picture(3, 37), n)[0]; expect(Math.abs(two - 0.5)).toBeGreaterThan(0.25); expect(focusOf(picture(), n)).toEqual([0.5, 0.5]);
});
