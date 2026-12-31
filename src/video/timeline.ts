import { bestStart, type Beats } from './beats';
import { countBeats, type Shot, type Template } from './templates';

export interface Cut { shot: Shot; from: number; to: number; /** Which photos, counted across the whole video. */ slots: number[]; /** Its place among the cuts. */ n: number; /** The word it shows. */ word?: string }
/** Everything needed to draw the video at any moment. Times are seconds from its first frame. */
export interface Timeline { template: Template; /** Where in the song it begins. */ start: number; length: number; cuts: Cut[]; pulses: number[] }

/** Beats per count: a slow song is cut on half beats for a fast template, a fast one on every second beat for a slow template. */
export function stride(t: Template, b: Beats): 0.5 | 1 | 2 {
  const beat = 60 / b.bpm; return ([1, 2, 0.5] as const).reduce((best, k) => (Math.abs(Math.log((beat * k) / t.pace)) < Math.abs(Math.log((beat * best) / t.pace)) - 0.05 ? k : best), 1);
}
/** The time of a beat, also between beats and past the last one. */
export function beatTime(b: Beats, i: number): number {
  const gap = 60 / b.bpm, last = b.beats.length - 1; if (last < 0) return i * gap;
  if (i <= 0) return b.beats[0] + i * gap; if (i >= last) return b.beats[last] + (i - last) * gap;
  const k = Math.floor(i); return b.beats[k] + (b.beats[k + 1] - b.beats[k]) * (i - k);
}
export const beatsNeeded = (t: Template, b: Beats) => countBeats(t) * stride(t, b);
/** The last beat a video can begin on and still have music to its end. */
export const lastStart = (t: Template, b: Beats) => { const n = Math.ceil(beatsNeeded(t, b)); let i = b.beats.length - 1; while (i > 0 && beatTime(b, i + n) > b.duration) i--; return Math.max(0, i); };
export const chooseStart = (t: Template, b: Beats) => Math.min(lastStart(t, b), bestStart(b, Math.ceil(beatsNeeded(t, b))));

/** Shares words out over the shots that show them. Too many are grouped; too few start over. */
export function shareWords(text: string, shots: number): string[] {
  const w = text.trim().split(/\s+/).filter(Boolean); if (!w.length || !shots) return [];
  return w.length <= shots ? Array.from({ length: shots }, (_, i) => w[i % w.length]) : Array.from({ length: shots }, (_, i) => w.slice(Math.round((i * w.length) / shots), Math.round(((i + 1) * w.length) / shots)).join(' '));
}
/** `nudge` moves every cut by the same few milliseconds, for ears that hear the beat a little earlier or later. */
export function makeTimeline(t: Template, b: Beats, startBeat: number, nudge = 0, words = ''): Timeline {
  const k = stride(t, b), start = beatTime(b, startBeat), when = (count: number) => (count ? beatTime(b, startBeat + count * k) - start + nudge : 0);
  let count = 0, slot = 0, said = 0; const total = countBeats(t), shown = shareWords(words.trim() || (t.words ?? ''), t.shots.filter((s) => s.fx === 'word').length);
  const cuts = t.shots.map((shot, n) => { const from = when(count); count += shot.beats; return { shot, from, to: count === total ? beatTime(b, startBeat + count * k) - start : when(count), slots: shot.needs.map(() => slot++), n, word: shot.fx === 'word' ? shown[said++] : undefined }; });
  const length = cuts.at(-1)!.to, pulses = Array.from({ length: total }, (_, i) => when(i));
  return { template: t, start, length, cuts, pulses };
}

/** How well a template suits a song, 0 to 1. */
export function fit(t: Template, b: Beats): number {
  const pace = Math.abs(Math.log2(((60 / b.bpm) * stride(t, b)) / t.pace)); return Math.max(0, 1 - Math.abs(t.energy - b.energy) * 1.2 - pace * 0.8);
}
export const ranked = (list: Template[], b: Beats) => [...list].sort((x, y) => fit(y, b) - fit(x, b));
