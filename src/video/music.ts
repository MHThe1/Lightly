import type { Beats } from './beats';
import { RATE, SAMPLES } from './songs';
import type { Answer, Ask } from './worker';

export interface Track { id: string; name: string; own: boolean; buffer: AudioBuffer; beats: Beats; /** Loudness along the song, 0 to 1, for the picture of it. */ shape: number[] }
export class BadSong extends Error {}
/** Longer than any song, and as much sound as a phone can comfortably hold. */
const LONGEST = 12 * 60;

function ask(q: Ask, move: Transferable[] = []): Promise<Exclude<Answer, { problem: string }>> {
  return new Promise((done, fail) => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }: MessageEvent<Answer>) => { w.terminate(); if ('problem' in data) fail(new Error(data.problem)); else done(data); };
    w.onerror = (e) => { w.terminate(); fail(new Error(e.message)); }; w.postMessage(q, move);
  });
}
function shapeOf(b: AudioBuffer, parts = 160): number[] {
  const d = b.getChannelData(0), size = Math.max(1, Math.floor(d.length / parts)), step = Math.max(1, Math.floor(size / 400));
  const v = Array.from({ length: parts }, (_, p) => { let s = 0, n = 0; for (let i = p * size; i < Math.min(d.length, (p + 1) * size); i += step) { s += d[i] ** 2; n++; } return Math.sqrt(s / (n || 1)); }), top = Math.max(...v) || 1;
  return v.map((x) => x / top);
}
const made = new Map<string, Promise<Track>>();
export function sampleTrack(id: string): Promise<Track> {
  const known = made.get(id); if (known) return known;
  const track = ask({ sample: id }).then(({ beats, left, right }) => {
    const buffer = new AudioBuffer({ length: left!.length, numberOfChannels: 2, sampleRate: RATE }); buffer.copyToChannel(left!, 0); buffer.copyToChannel(right!, 1);
    return { id, name: SAMPLES.find((s) => s.id === id)!.name, own: false, buffer, beats, shape: shapeOf(buffer) };
  });
  made.set(id, track); track.catch(() => made.delete(id)); return track;
}
export async function fileTrack(file: File): Promise<Track> {
  let buffer: AudioBuffer;
  try { buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await file.arrayBuffer()); } catch { throw new BadSong('This file could not be played as a song'); }
  if (buffer.duration > LONGEST) throw new BadSong('Choose a song shorter than 12 minutes');
  if (buffer.duration < 5) throw new BadSong('Choose a song longer than 5 seconds');
  const sound = new Float32Array(buffer.length); for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; i++) sound[i] += d[i] / buffer.numberOfChannels; }
  const { beats } = await ask({ sound, rate: buffer.sampleRate }, [sound.buffer]);
  return { id: `own:${file.name}:${file.size}`, name: file.name.replace(/\.\w+$/, '') || 'Your song', own: true, buffer, beats, shape: shapeOf(buffer) };
}

/** The stretch of the song a video uses, with a soft end. */
export function clip(b: AudioBuffer, start: number, length: number): AudioBuffer {
  const rate = b.sampleRate, n = Math.max(1, Math.round(length * rate)), from = Math.max(0, Math.round(start * rate)), channels = Math.min(2, b.numberOfChannels), out = new AudioBuffer({ length: n, numberOfChannels: channels, sampleRate: rate });
  const rise = 0.005 * rate, fall = Math.min(n / 4, 0.4 * rate);
  for (let c = 0; c < channels; c++) { const src = b.getChannelData(c), to = out.getChannelData(c); for (let i = 0; i < n; i++) to[i] = (src[from + i] ?? 0) * Math.min(1, i / rise, (n - i) / fall); }
  return out;
}

/** Plays a clip over and over, and knows what is being heard right now. */
export class Player {
  private ctx?: AudioContext; private node?: AudioBufferSourceNode; private began = 0; private length = 1;
  async play(sound: AudioBuffer) {
    this.stop();
    if (!this.ctx) { this.ctx = new AudioContext(); const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } // otherwise an iPhone on silent plays nothing
    const { ctx } = this, node = ctx.createBufferSource(); node.buffer = sound; node.loop = true; node.connect(ctx.destination); this.node = node; this.length = sound.duration;
    if (ctx.state !== 'running') await ctx.resume();
    if (this.node !== node) return; // stopped or replaced while the sound was waking up
    this.began = ctx.currentTime + 0.05; node.start(this.began);
  }
  stop() { try { this.node?.stop(); } catch { /* not started yet */ } this.node?.disconnect(); this.node = undefined; }
  /** Seconds into the clip, allowing for the time sound takes to reach the speaker. */
  now(): number { const c = this.ctx; if (!c || !this.began) return 0; return Math.max(0, c.currentTime - this.began - (c.outputLatency || c.baseLatency || 0)) % this.length; }
}
