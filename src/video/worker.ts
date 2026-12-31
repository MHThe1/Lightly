import { findBeats, type Beats } from './beats';
import { play, RATE, SAMPLES } from './songs';

// Making and studying a song takes a moment, so it happens away from the screen.
export type Ask = { sample: string } | { sound: Float32Array<ArrayBuffer>; rate: number };
export type Answer = { beats: Beats; left?: Float32Array<ArrayBuffer>; right?: Float32Array<ArrayBuffer> } | { problem: string };
const reply = (a: Answer, move: Transferable[] = []) => (self as unknown as Worker).postMessage(a, move);

self.onmessage = ({ data }: MessageEvent<Ask>) => {
  try {
    if ('sound' in data) return reply({ beats: findBeats(data.sound, data.rate) });
    const [l, r] = play(SAMPLES.find((s) => s.id === data.sample)!), left = new Float32Array(l), right = new Float32Array(r);
    reply({ beats: findBeats(l.map((v, i) => (v + r[i]) / 2), RATE), left, right }, [left.buffer, right.buffer]);
  } catch (e) { reply({ problem: String(e) }); }
};
