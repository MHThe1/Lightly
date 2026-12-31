// Finds the beat of a song from its sound alone. Everything here is plain arithmetic, so it runs in a worker and in tests.
export interface Beats {
  bpm: number;
  /** Seconds. */
  beats: number[];
  /** Which of the first four beats starts a bar. */
  first: number;
  /** Loudness at each beat, 0 to 1. */
  levels: number[];
  /** How driving the song is, 0 to 1. */
  energy: number;
  /** False when the tempo wanders, so that cuts follow each beat as played. */
  steady: boolean;
  duration: number;
}
const SIZE = 1024, BANDS = 32, FPS = 100;

/** In place, for power-of-two lengths. */
function fft(re: Float32Array, im: Float32Array, cos: Float32Array, sin: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) {
      const c = cos[k * step], s = sin[k * step], a = i + k, b = a + half, x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}

/** For every hundredth of a second: how much new sound begins, how much of it is bass, and which notes are sounding. */
function listen(x: Float32Array, rate: number) {
  const hop = rate / FPS, n = Math.max(1, Math.floor(x.length / hop)), onset = new Float32Array(n), bass = new Float32Array(n), notes = new Float32Array(n * 12);
  const re = new Float32Array(SIZE), im = new Float32Array(SIZE), hann = re.map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
  const cos = new Float32Array(SIZE / 2).map((_, i) => Math.cos((2 * Math.PI * i) / SIZE)), sin = new Float32Array(SIZE / 2).map((_, i) => Math.sin((2 * Math.PI * i) / SIZE));
  const bin = rate / SIZE, edges = [2]; for (let b = 1; b <= BANDS; b++) edges.push(Math.min(SIZE / 2, Math.max(edges[b - 1] + 1, Math.round((40 * (Math.min(10000, rate / 2) / 40) ** (b / BANDS)) / bin))));
  const pitch = Array.from({ length: SIZE / 2 }, (_, i) => { const f = i * bin; return f < 180 || f > 2200 ? -1 : ((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12; });
  const past = [new Float32Array(BANDS), new Float32Array(BANDS)];
  for (let f = 0; f < n; f++) {
    const from = Math.round(f * hop) - SIZE / 2;
    for (let i = 0; i < SIZE; i++) { re[i] = (x[from + i] ?? 0) * hann[i]; im[i] = 0; }
    fft(re, im, cos, sin);
    const old = past[f % 2];
    for (let b = 0; b < BANDS; b++) {
      let sum = 0; for (let k = edges[b]; k < edges[b + 1]; k++) { const p = Math.hypot(re[k], im[k]); sum += p; if (pitch[k] >= 0) notes[f * 12 + pitch[k]] += p; }
      const v = Math.log1p(sum * 4), rise = Math.max(0, v - old[b]); old[b] = v;
      if (f > 1) { onset[f] += rise; if (edges[b] * bin < 150) bass[f] += rise; }
    }
  }
  return { onset, bass, notes, n };
}

/** Keeps what stands out from its surroundings, in units of its own spread. */
function standout(v: Float32Array): Float32Array {
  const n = v.length, out = new Float32Array(n), w = FPS / 2; let sum = 0, a = 0, b = 0, sq = 0;
  for (let i = 0; i < n; i++) { while (b < Math.min(n, i + w)) sum += v[b++]; while (a < i - w) sum -= v[a++]; out[i] = Math.max(0, v[i] - sum / (b - a)); sq += out[i] ** 2; }
  const spread = Math.sqrt(sq / n) || 1; return out.map((o) => o / spread);
}
const soften = (v: Float32Array) => v.map((x, i) => (v[i - 2] ?? 0) * 0.1 + (v[i - 1] ?? 0) * 0.25 + x * 0.3 + (v[i + 1] ?? 0) * 0.25 + (v[i + 2] ?? 0) * 0.1);
const at = (v: Float32Array, i: number) => { const k = Math.floor(i), f = i - k; return (v[k] ?? 0) * (1 - f) + (v[k + 1] ?? 0) * f; };

/** The most likely time between beats, in frames. Repeats at two, three and four beats count too, and very slow or fast readings less. */
function findPeriod(o: Float32Array): number {
  const longest = Math.min(o.length - 1, 420), repeat = new Float32Array(longest + 2);
  for (let lag = 20; lag <= longest; lag++) { let s = 0; for (let i = lag; i < o.length; i++) s += o[i] * o[i - lag]; repeat[lag] = s / (o.length - lag); }
  let best = 50, top = -1;
  for (let p = (FPS * 60) / 190; p <= (FPS * 60) / 62; p += 0.25) {
    const score = (at(repeat, p) + 0.6 * at(repeat, 2 * p) + 0.35 * at(repeat, 3 * p) + 0.5 * at(repeat, 4 * p)) * Math.exp(-0.5 * (Math.log2((FPS * 60) / p / 118) / 0.75) ** 2);
    if (score > top) { top = score; best = p; }
  }
  return best;
}
/** Follows the beat as it was played: each one should be loud and about one period after the last. */
function follow(o: Float32Array, p: number): number[] {
  const n = o.length, score = new Float32Array(n), from = new Int32Array(n).fill(-1), near = Math.round(p / 2), far = Math.round(p * 2);
  const cost = Array.from({ length: far + 1 }, (_, d) => (d < near ? 0 : 100 * Math.log(d / p) ** 2));
  for (let i = 0; i < n; i++) {
    let top = 0; for (let d = near; d <= far && d <= i; d++) { const s = score[i - d] - cost[d]; if (s > top) { top = s; from[i] = i - d; } }
    score[i] = o[i] + top;
  }
  let end = n - 1; for (let i = Math.max(0, n - Math.ceil(p * 1.5)); i < n; i++) if (score[i] > score[end]) end = i;
  const out: number[] = []; for (let i = end; i >= 0; i = from[i]) out.push(i); return out.reverse();
}
const mean = (list: ArrayLike<number>) => { let s = 0; for (let i = 0; i < list.length; i++) s += list[i]; return s / (list.length || 1); };

/** Most recorded music keeps exact time. An even grid is then truer than any single beat. */
function evenGrid(o: Float32Array, p: number): { start: number; step: number; score: number } {
  let best = { start: 0, step: p, score: -1 };
  const search = (steps: number[], starts: (step: number) => number[]) => { for (const step of steps) for (const start of starts(step)) { let s = 0, c = 0; for (let t = start; t < o.length; t += step) { s += at(o, t); c++; } if (s / c > best.score) best = { start, step, score: s / c }; } };
  const range = (a: number, b: number, d: number) => Array.from({ length: Math.floor((b - a) / d) + 1 }, (_, i) => a + i * d), drift = Math.min(p / 20, 1.5 / (o.length / p));
  search(range(p * 0.97, p * 1.03, drift), (s) => range(0, s, 1.5));
  for (const k of [1, 0.25]) { const b = best; search(range(b.step - drift * k, b.step + drift * k, (drift * k) / 6), () => range(Math.max(0, b.start - 3 * k), b.start + 3 * k, 0.5 * k)); }
  return best;
}

/** The first beat of a bar is where the bass lands and the chord changes. */
function findBar(beats: number[], bass: Float32Array, notes: Float32Array): number {
  const chord = beats.map((b, i) => {
    const v = new Float32Array(12), to = Math.min(notes.length / 12, Math.round(beats[i + 1] ?? b)); for (let f = Math.round(b) + 3; f < to; f++) for (let k = 0; k < 12; k++) v[k] += notes[f * 12 + k];
    const size = Math.hypot(...v) || 1; return v.map((x) => x / size);
  });
  const low = [0, 0, 0, 0], change = [0, 0, 0, 0];
  beats.forEach((b, i) => { low[i % 4] += Math.max(at(bass, b - 1), at(bass, b), at(bass, b + 1)); if (i) change[i % 4] += 1 - chord[i].reduce((s, x, k) => s + x * chord[i - 1][k], 0); });
  const a = mean(low) || 1, c = mean(change) || 1, score = low.map((v, k) => v / a + 1.5 * (change[k] / c));
  return score.indexOf(Math.max(...score));
}

export function findBeats(sound: Float32Array, rate: number): Beats {
  const k = Math.max(1, Math.round(rate / 22050)), x = new Float32Array(Math.floor(sound.length / k));
  for (let i = 0; i < x.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += sound[i * k + j]; x[i] = s / k; }
  const r = rate / k, { onset, bass, notes, n } = listen(x, r), sharp = standout(onset), o = soften(sharp), p = findPeriod(o);
  const played = follow(o, p), even = evenGrid(o, p), steady = even.score > 0.8 * mean(played.map((i) => o[i]));
  const frames = steady ? Array.from({ length: Math.max(0, Math.ceil((n - even.start) / even.step)) }, (_, i) => even.start + i * even.step) : played;
  const gap = steady ? even.step : frames.length > 1 ? (frames[frames.length - 1] - frames[0]) / (frames.length - 1) : p;
  const loud = frames.map((f) => { let s = 0; const from = Math.round((f / FPS) * r), to = Math.min(x.length, from + Math.round((gap / FPS) * r)); for (let i = from; i < to; i++) s += x[i] ** 2; return Math.sqrt(s / Math.max(1, to - from)); });
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.95)] || 1, bpm = (60 * FPS) / gap;
  let hits = 0; for (let i = 1; i < n - 1; i++) if (sharp[i] > 1 && sharp[i] >= sharp[i - 1] && sharp[i] > sharp[i + 1]) hits++;
  return {
    bpm: Math.round(bpm * 10) / 10, beats: frames.map((f) => f / FPS), first: findBar(frames, bass, notes),
    levels: loud.map((v) => Math.min(1, v / top)), energy: Math.min(1, Math.max(0, 0.5 * ((bpm - 70) / 75) + 0.5 * (hits / (n / FPS) / 7))), steady, duration: sound.length / rate,
  };
}

/** The part worth using: loud from its first beat, ideally just as the song opens up. Always the start of a bar. */
export function bestStart(b: Beats, length: number): number {
  let best = b.first, top = -Infinity;
  for (let i = b.first; i + length < b.beats.length; i += 4) {
    const score = mean(b.levels.slice(i, i + length)) + 0.6 * Math.max(0, mean(b.levels.slice(i, i + 4)) - (i >= 4 ? mean(b.levels.slice(i - 4, i)) : 0)) - i * 0.0005;
    if (score > top) { top = score; best = i; }
  }
  return best;
}
