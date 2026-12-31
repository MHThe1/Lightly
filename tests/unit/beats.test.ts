import { expect, test } from 'vitest';
import { bestStart, findBeats } from '../../src/video/beats';
import { play, RATE, sampleBeats, SAMPLES } from '../../src/video/songs';

const mono = ([l, r]: [Float32Array, Float32Array]) => l.map((v, i) => (v + r[i]) / 2);
/** How far each true beat is from the nearest one found, in milliseconds. */
const misses = (truth: number[], found: number[]) => truth.map((t) => 1000 * found.reduce((b, f) => (Math.abs(f - t) < Math.abs(b) ? f - t : b), 9));

for (const s of SAMPLES) test(`finds every beat of ${s.name}, where its bars begin, and a good place to start`, () => {
  const b = findBeats(mono(play(s)), RATE), truth = sampleBeats(s), off = misses(truth, b.beats);
  if (process.env.SHOW) console.log(s.name, b.bpm, 'first', b.first, b.beats[0].toFixed(3), 'off avg', (off.reduce((x, y) => x + y) / off.length).toFixed(1), 'worst', Math.max(...off.map(Math.abs)).toFixed(1), 'energy', b.energy.toFixed(2), b.steady, 'start', b.beats[bestStart(b, 16)].toFixed(2), 'drop', truth[s.drop * 4].toFixed(2));
  expect(b.steady).toBe(true); expect(Math.abs(b.bpm - s.bpm)).toBeLessThan(0.2);
  expect(Math.max(...off.map(Math.abs))).toBeLessThan(20);
  expect(Math.abs(b.beats[b.first] - truth[0]) % ((4 * 60) / s.bpm)).toBeLessThan(0.02);
  expect(bestStart(b, 16) % 4).toBe(b.first);
  if (s.id !== 'slow-gold') expect(Math.abs(b.beats[bestStart(b, 16)] - truth[s.drop * 4])).toBeLessThan(0.02); // that one has no real drop
});
test('follows a tempo that drifts', () => {
  const x = new Float32Array(RATE * 30), truth: number[] = [];
  for (let t = 0.4, i = 0; t < 29; i++) { truth.push(t); for (let k = 0; k < 3000; k++) x[Math.round(t * RATE) + k] += Math.sin((k / RATE) * 2 * Math.PI * (i % 4 ? 900 : 300)) * Math.exp(-k / 500); t += 60 / (100 + 8 * Math.sin(t / 5)); }
  const b = findBeats(x, RATE), off = misses(truth, b.beats).map(Math.abs).sort((a, c) => a - c);
  expect(b.steady).toBe(false); expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(35);
});
test('silence and very short sounds do not break it', () => { for (const n of [10, 2000, RATE * 3]) expect(findBeats(new Float32Array(n), RATE).beats.every(Number.isFinite)).toBe(true); });
