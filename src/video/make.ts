import { cropSize } from '../engine/geometry';
import { renderPixels } from '../engine/save';
import type { Edit } from '../model/edit';
import { openPhoto } from '../photo/open';
import { cutAt, drawFrame, FPS, HEIGHT, type Plate, WIDTH } from './draw';
import { WORD_FONT } from './effects';
import type { Subject } from './subject';
import type { Timeline } from './timeline';

export interface Source { file: File; edit: Edit; focus: [number, number]; subject?: Subject | null }
export class CannotMake extends Error {}
/** Photos held at full size at one time; a phone has room for a few. */
const HELD = 4;

/** Makes the MP4 on this device. `photos` has one entry for each slot. */
export async function makeVideo(tl: Timeline, photos: Source[], sound: AudioBuffer | null, onProgress: (done: number) => void, signal: AbortSignal): Promise<Blob> {
  const { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('mediabunny');
  const quality = new Quality({ bitrate: 12_000_000 });
  if (typeof VideoEncoder === 'undefined' || !(await canEncodeVideo('avc', { width: WIDTH, height: HEIGHT, quality }))) throw new CannotMake('This browser can’t make videos. Try a current version of Chrome, Edge or Safari.');
  if (sound && !(await canEncodeAudio('aac', { numberOfChannels: sound.numberOfChannels, sampleRate: sound.sampleRate }))) (await import('@mediabunny/aac-encoder')).registerAacEncoder();

  const held = new Map<Source, Plate>();
  const plate = async (s: Source): Promise<Plate> => {
    const known = held.get(s); if (known) { held.delete(s); held.set(s, known); return known; }
    const photo = await openPhoto(s.file);
    try {
      const [w, h] = cropSize(s.edit.geo, photo.width, photo.height), k = Math.min(1, (s.subject ? 1.3 : 1.17) * Math.max(WIDTH / w, HEIGHT / h));
      const made = { image: await renderPixels(photo, s.edit, Math.round(Math.max(w, h) * k), undefined, signal), focus: s.focus, subject: s.subject };
      held.set(s, made); for (const old of held.keys()) { if (held.size <= HELD) break; held.delete(old); }
      return made;
    } finally { photo.bitmap.close(); }
  };

  const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
  const x = canvas.getContext('2d', { alpha: false })!, target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const video = new CanvasSource(canvas, { codec: 'avc', quality, keyFrameInterval: 1 }); output.addVideoTrack(video, { frameRate: FPS });
  const audio = sound && new AudioBufferSource({ codec: 'aac', quality: new Quality({ bitrate: 192_000 }) }); if (audio) output.addAudioTrack(audio);
  await document.fonts.load(WORD_FONT, tl.cuts.map((c) => c.word ?? '').join('')).catch(() => {});
  try {
    await output.start();
    const frames = Math.max(1, Math.round(tl.length * FPS)), hear = audio ? audio.add(sound).then(() => audio.close()) : Promise.resolve(); hear.catch(() => {});
    let ready = -1; const plates: (Plate | undefined)[] = [];
    for (let f = 0; f < frames; f++) {
      const t = (f + 0.5) / FPS, i = cutAt(tl, t); // the middle of the frame, so a cut is never more than half a frame from its beat
      if (i !== ready) { ready = i; plates.length = 0; for (const c of [tl.cuts[i], tl.cuts[i + 1], tl.cuts[i - 1]]) for (const s of c?.slots ?? []) plates[s] = await plate(photos[s]); }
      signal.throwIfAborted(); drawFrame(x, tl, plates, t); await video.add(f / FPS, 1 / FPS);
      if (f % 6 === 0) { onProgress(f / frames); await new Promise((r) => setTimeout(r)); }
    }
    video.close(); await hear; await output.finalize(); onProgress(1);
    return new Blob([target.buffer!], { type: 'video/mp4' });
  } catch (e) { await output.cancel().catch(() => {}); throw e; }
}
