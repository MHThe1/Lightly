// Sample songs, written as notes and played by a small synthesizer, so there is nothing to download and nobody else's music in the app.
export interface Sample { id: string; name: string; mood: string; bpm: number; bars: number; /** The bar where the full beat comes in. */ drop: number }
export const SAMPLES: Sample[] = [
  { id: 'runway', name: 'Runway', mood: 'House', bpm: 122, bars: 20, drop: 4 },
  { id: 'night-run', name: 'Night Run', mood: 'Phonk', bpm: 140, bars: 22, drop: 6 },
  { id: 'postcards', name: 'Postcards', mood: 'Pop', bpm: 104, bars: 18, drop: 4 },
  { id: 'slow-gold', name: 'Slow Gold', mood: 'Lo-fi', bpm: 84, bars: 14, drop: 2 },
];
export const RATE = 44100;
/** Quiet before the first beat, as real recordings have. */
export const LEAD_IN = 0.12;

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12), TAU = Math.PI * 2;
/** Chords by bar, as MIDI notes. */
const CHORDS: Record<string, number[][]> = {
  runway: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]],
  'night-run': [[52, 59, 64], [52, 59, 64], [48, 55, 60], [50, 57, 62]],
  postcards: [[60, 64, 67, 71], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]],
  'slow-gold': [[50, 57, 60, 65], [55, 59, 65, 69], [48, 55, 59, 64], [57, 60, 64, 67]],
};
const COWBELL = [0, 0, 3, 0, 7, 5, 3, -2, 0, 0, 3, 0, 10, 7, 5, 3];

class Mixer {
  readonly l: Float32Array; readonly r: Float32Array; private seed = 7;
  constructor(readonly n: number) { this.l = new Float32Array(n); this.r = new Float32Array(n); }
  noise() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 1073741824 - 1; }
  private made = new Map<string, Float32Array>();
  /** Adds one sound. Each distinct sound is computed once and then reused: `wave` gets the seconds since it began. */
  add(name: string, at: number, length: number, gain: number, pan: number, wave: (t: number) => number) {
    let sound = this.made.get(name);
    if (!sound) { sound = new Float32Array(Math.round(length * RATE)); for (let i = 0; i < sound.length; i++) { const t = i / RATE; sound[i] = wave(t) * Math.min(1, (length - t) * 200); } this.made.set(name, sound); }
    const from = Math.round(at * RATE), n = Math.min(sound.length, this.n - from), a = gain * Math.min(1, 1 - pan), b = gain * Math.min(1, 1 + pan);
    for (let i = 0; i < n; i++) { this.l[from + i] += sound[i] * a; this.r[from + i] += sound[i] * b; }
  }
  kick(at: number, gain = 0.9, hold = 9) { this.add(`kick${hold}`, at, 0.4, gain, 0, (t) => Math.sin(TAU * (46 * t + 3.4 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * hold) + (t < 0.004 ? 0.4 : 0)); }
  clap(at: number, gain = 0.45) { let low = 0; this.add('clap', at, 0.24, gain, 0.05, (t) => { const n = this.noise(); low += (n - low) * 0.22; return (n - low) * Math.exp(-t * 20) + Math.sin(TAU * 190 * t) * Math.exp(-t * 30) * 0.5; }); }
  hat(at: number, gain = 0.14, open = false) { let last = 0; this.add(`hat${open}`, at, open ? 0.2 : 0.05, gain, 0.25, (t) => { const n = this.noise(), v = n - last; last = n; return v * Math.exp(-t * (open ? 16 : 70)); }); }
  bass(at: number, length: number, note: number, gain = 0.34, drive = 1.5) { const f = hz(note); this.add(`bass${note}/${length}`, at, length, gain, 0, (t) => Math.tanh(drive * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t))) * Math.min(1, t * 150) * Math.exp(-t * 1.6)); }
  /** A soft held chord. */
  pad(at: number, length: number, notes: number[], gain: number) {
    notes.forEach((note, i) => { const f = hz(note); this.add(`pad${note}`, at, length, gain, (i % 2 ? 1 : -1) * 0.35, (t) => { let v = 0; for (let k = 1; k <= 5; k++) v += Math.sin(TAU * f * k * t * (1 + 0.0016 * (k % 2 ? 1 : -1))) / (k * k); return v * Math.min(1, t * 6) * Math.min(1, (length - t) * 5); }); });
  }
  /** A short struck note with two echoes. */
  pluck(at: number, note: number, gain: number, bright: number, fade: number, echo: number) {
    const f = hz(note);
    for (const [k, g, p] of [[0, 1, -0.1], [1, 0.35, 0.5], [2, 0.14, -0.5]]) this.add(`pluck${note}/${fade}`, at + k * echo, 0.9, gain * g, p, (t) => (Math.sin(TAU * f * t) + bright * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 6) + bright * 0.6 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 11)) * Math.exp(-t * fade) * Math.min(1, t * 500));
  }
  cowbell(at: number, note: number, gain: number) { const f = hz(note); this.add(`bell${note}`, at, 0.32, gain, 0.1, (t) => Math.tanh(2.2 * (Math.sign(Math.sin(TAU * f * t)) + Math.sign(Math.sin(TAU * f * 1.483 * t))) * 0.5) * Math.exp(-t * 11)); }
  /** Noise that swells into the next section. */
  rise(at: number, length: number, gain: number) { let low = 0; this.add('rise', at, length, gain, 0, (t) => { const n = this.noise(); low += (n - low) * (0.02 + 0.5 * (t / length) ** 2); return low * (t / length) ** 2; }); }
  finish(): [Float32Array, Float32Array] {
    let top = 0; for (const c of [this.l, this.r]) for (let i = 0; i < this.n; i++) { c[i] = Math.tanh(c[i] * 1.1); top = Math.max(top, Math.abs(c[i])); }
    const tail = RATE * 1.5; for (const c of [this.l, this.r]) for (let i = 0; i < this.n; i++) c[i] *= (0.92 / top) * Math.min(1, (this.n - i) / tail);
    return [this.l, this.r];
  }
}

export const sampleBeats = (s: Sample) => Array.from({ length: s.bars * 4 }, (_, i) => LEAD_IN + (i * 60) / s.bpm);

export function play(s: Sample): [left: Float32Array, right: Float32Array] {
  const beat = 60 / s.bpm, bar = beat * 4, m = new Mixer(Math.ceil((LEAD_IN + s.bars * bar + 1) * RATE)), chords = CHORDS[s.id];
  for (let b = 0; b < s.bars; b++) {
    const at = LEAD_IN + b * bar, chord = chords[b % chords.length], full = b >= s.drop, q = (n: number) => at + n * beat;
    if (b === s.drop - 1) m.rise(at, bar, 0.7);
    if (s.id === 'runway') {
      for (let i = 0; i < 4; i++) { if (full || b >= 2) m.kick(q(i), full ? 0.9 : 0.5); if (full) { m.hat(q(i + 0.5), 0.2, true); m.hat(q(i + 0.25)); m.hat(q(i + 0.75)); m.bass(q(i + 0.5), beat * 0.45, chord[0] - 24); } }
      if (full) { m.clap(q(1)); m.clap(q(3)); }
      for (const n of [0, 0.75, 1.5, 2.5, 3.25]) for (const note of chord) m.pluck(q(n), note, full ? 0.075 : 0.06, 0.7, 7, beat * 0.75);
      m.pad(at, bar, chord, 0.022);
    } else if (s.id === 'night-run') {
      for (let i = 0; i < 16; i++) if (full || b >= 2) m.cowbell(q(i / 4), 76 + COWBELL[i] + (chord[0] - 52), i % 2 ? 0.05 : 0.12);
      if (full) { for (const n of [0, 1.5, 2, 3.5]) m.kick(q(n), n % 1 ? 0.6 : 0.95, 6); m.clap(q(1), 0.5); m.clap(q(3), 0.5); for (let i = 0; i < 8; i++) m.hat(q(i / 2), 0.13); m.bass(q(0), beat * 1.9, chord[0] - 24, 0.42, 4); m.bass(q(2), beat * 1.9, chord[0] - 24, 0.42, 4); }
      m.pad(at, bar, chord, full ? 0.03 : 0.05);
    } else if (s.id === 'postcards') {
      for (const [i, n] of [0, 2, 1, 3, 2, 1, 3, 2].entries()) m.pluck(q(i / 2), chord[n] + 12, i ? 0.13 : 0.17, 0.4, 5, beat * 0.5);
      if (full) { m.kick(q(0)); m.kick(q(2)); m.kick(q(2.5), 0.5); m.clap(q(1), 0.36); m.clap(q(3), 0.36); for (let i = 0; i < 8; i++) m.hat(q(i / 2), i % 2 ? 0.14 : 0.09); m.bass(q(0), beat * 1.4, chord[0] - 24); m.bass(q(2), beat * 1.4, chord[0] - 24); } else m.kick(q(0), 0.4);
      m.pad(at, bar, chord, 0.03);
    } else {
      for (const note of chord) { m.pluck(q(0), note, 0.12, 0.25, 2.2, beat * 0.66); m.pluck(q(2.5), note, 0.07, 0.25, 3, beat * 0.66); }
      m.pluck(q(1.5), chord[3] + 12, 0.09, 0.2, 4, beat * 0.66); m.pluck(q(3), chord[2] + 12, 0.08, 0.2, 4, beat * 0.66);
      if (full) { m.kick(q(0), 0.7); m.kick(q(2.66), 0.45); m.clap(q(1), 0.24); m.clap(q(3), 0.24); for (let i = 0; i < 4; i++) { m.hat(q(i), 0.07); m.hat(q(i + 0.64), 0.045); } }
      m.bass(q(0), beat * 1.8, chord[0] - 12, 0.2, 1);
    }
  }
  return m.finish();
}
