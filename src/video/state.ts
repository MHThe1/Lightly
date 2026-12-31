import { useSyncExternalStore } from 'react';
import { Engine } from '../engine/engine';
import { applyPreset, fresh, isUntouched, resolve, type Edit } from '../model/edit';
import { openPhoto, scaled } from '../photo/open';
import { COLLECTIONS } from '../presets';
import { getState, set as setApp, toast } from '../ui/store';
import { drawFrame, findFocus, HEIGHT, WIDTH, type Plate } from './draw';
import { WORD_FONT } from './effects';
import type { Source } from './make';
import { BadSong, clip, fileTrack, Player, sampleTrack, type Track } from './music';
import { SAMPLES } from './songs';
import { findSubject, type Subject } from './subject';
import { cutsOut, slots, TEMPLATES } from './templates';
import { chooseStart, lastStart, makeTimeline, ranked, type Timeline } from './timeline';

export interface Item { id: number; file: File; small: HTMLCanvasElement; wide: boolean; scale: number; /** What was done to this photo in the editor, which it keeps. */ saved: Edit | null; plate: Plate; edit: Edit; /** Null when it has no clear one; undefined until someone has looked. */ subject?: Subject | null; /** Leave this photo whole. */ whole?: boolean }
export type VideoTab = 'music' | 'template' | 'photos';
interface State {
  tab: VideoTab; track: Track | null; own: Track | null; loading: string | null;
  template: string; /** The person chose the template, so a new song leaves it alone. */ picked: boolean;
  start: number; nudge: number; items: Item[];
  /** A preset id, null for no look, or undefined to wear the template's own. */
  look: string | null | undefined; playing: boolean;
  /** Typed for templates that show words. */ words: string;
  /** Photos whose subject is still to be found. */ cutting: number;
}
let state: State = { tab: 'music', track: null, own: null, loading: null, template: TEMPLATES[0].id, picked: false, start: 0, nudge: 0, items: [], look: undefined, playing: false, words: '', cutting: 0 };
const listeners = new Set<() => void>();
export const get = () => state;
export function set(patch: Partial<State>) { state = { ...state, ...patch }; listeners.forEach((f) => f()); }
export const useVideo = <T,>(pick: (s: State) => T): T => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => pick(state));

export const PRESETS = new Map(COLLECTIONS.flatMap((c) => c.presets).map((p) => [p.id, p]));
export const templateOf = (s: State = state) => TEMPLATES.find((t) => t.id === s.template)!;
export const lookOf = (s: State = state) => (s.look === undefined ? templateOf(s).look : s.look);

let last: { key: unknown[]; line: Timeline } | null = null;
export function timeline(s: State = state): Timeline | null {
  if (!s.track) return null; const key = [s.track, s.template, s.start, s.nudge, s.words];
  if (!last || key.some((k, i) => k !== last!.key[i])) last = { key, line: makeTimeline(templateOf(s), s.track.beats, s.start, s.nudge / 1000, s.words) };
  return last.line;
}
/** A photo ready to draw, with its subject if the template cuts it out. */
export const plateOf = (it: Item, s: State = state): Plate => (it.subject && !it.whole && cutsOut(templateOf(s)) ? { image: it.plate.image, focus: it.subject.focus, subject: it.subject } : it.plate);
/** Photos fill the template in order, and start over when there are too few. */
export const plates = (s: State = state): (Plate | undefined)[] => { const all = s.items.map((it) => plateOf(it, s)); return slots(templateOf(s)).map((_, i) => all[i % all.length]); };
export const sources = (s: State = state): Source[] => slots(templateOf(s)).map((_, i) => { const it = s.items[i % s.items.length]; const { focus, subject } = plateOf(it, s); return { file: it.file, edit: it.edit, focus, subject }; });

// ---------- sound ----------
export const player = new Player();
export const soundOf = () => { const t = timeline(); return t && state.track ? clip(state.track.buffer, t.start, t.length) : null; };
export async function playVideo() { const s = soundOf(); if (!s) return; set({ playing: true }); try { await player.play(s); } catch { set({ playing: false }); } }
export function stopVideo() { player.stop(); if (state.playing) set({ playing: false }); }
/** Changes what is heard; if it was playing it carries on from the top. */
function retune(patch: Partial<State>) { set(patch); if (state.playing) void playVideo(); }

let asked = 0;
async function useTrack(name: string, load: () => Promise<Track>, play: boolean) {
  const me = ++asked; set({ loading: name });
  try {
    const track = await load(); if (me !== asked) return;
    const template = state.picked ? templateOf() : ranked(TEMPLATES.filter((t) => !cutsOut(t)), track.beats)[0]; // cutting out takes a download, so it waits to be asked for
    set({ loading: null, track, own: track.own ? track : state.own, template: template.id, start: chooseStart(template, track.beats), nudge: 0 });
    if (play || state.playing) void playVideo();
  } catch (e) { if (me !== asked) return; set({ loading: null }); toast(e instanceof BadSong ? e.message : 'This song could not be read'); }
}
export const chooseSample = (id: string, play = true) => useTrack(SAMPLES.find((s) => s.id === id)!.name, () => sampleTrack(id), play);
export const chooseFile = (file: File) => useTrack(file.name, () => fileTrack(file), true);
export const chooseOwn = () => { const t = state.own; if (t) void useTrack(t.name, () => Promise.resolve(t), true); };
export function chooseTemplate(id: string) {
  const t = TEMPLATES.find((x) => x.id === id)!; set({ template: id, picked: true, start: state.track ? chooseStart(t, state.track.beats) : 0 });
  if (state.look === undefined) void dress(); void cutOut(); void playVideo();
}
export function moveStart(beat: number) { if (!state.track) return; const start = Math.min(lastStart(templateOf(), state.track.beats), Math.max(0, beat)); if (start !== state.start) retune({ start }); }
export function setWords(words: string) { set({ words }); void document.fonts.load(WORD_FONT, words).then(() => set({})); }
export const setNudge = (nudge: number) => set({ nudge });
export const replay = () => { if (state.playing) void playVideo(); };

// ---------- photos ----------
let engine: Engine | null = null, nextId = 1;
const editFor = (saved: Edit | null, look: string | null): Edit => (saved && !isUntouched(saved) ? saved : applyPreset(fresh(), look ? (PRESETS.get(look) ?? null) : null));
/** Draws a photo with an edit. */
function render(it: Pick<Item, 'small' | 'wide' | 'scale'>, edit: Edit, size: number): HTMLCanvasElement {
  engine ??= new Engine(document.createElement('canvas')); engine.setImage(it.small, it.wide, it.scale);
  const pic = engine.picture(resolve(edit), edit.geo, size), c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.getContext('2d', { colorSpace: pic.colorSpace })!.putImageData(pic, 0, 0);
  return c;
}
function finish(it: Pick<Item, 'small' | 'wide' | 'scale'>, edit: Edit): Plate { const image = render(it, edit, 1280); return { image, focus: findFocus(image) }; }
const breathe = () => new Promise((r) => setTimeout(r));
let dressing = 0;
/** Puts the current look on every photo that has no edit of its own. */
async function dress() {
  const me = ++dressing;
  for (const { id } of state.items) {
    await breathe(); if (me !== dressing) return;
    const it = state.items.find((x) => x.id === id), edit = it && editFor(it.saved, lookOf()); if (!it || !edit || JSON.stringify(edit) === JSON.stringify(it.edit)) continue;
    const plate = finish(it, edit); set({ items: state.items.map((x) => (x.id === id ? { ...x, edit, plate } : x)) });
  }
}
export function chooseLook(look: string | null | undefined) { set({ look }); void dress(); }

let cutter: Promise<void> | null = null;
/** Finds the subject of every photo that has not been looked at, if the template wants them. Resolves when none are left. */
export function cutOut(): Promise<void> {
  const next = () => (cutsOut(templateOf()) ? state.items.filter((x) => x.subject === undefined && !x.whole) : []);
  if (!cutter && !next().length) return Promise.resolve();
  return (cutter ??= (async () => {
    try {
      for (let list = next(); list.length; list = next()) {
        const it = list[0]; set({ cutting: list.length }); await breathe();
        const subject = await findSubject(render(it, { ...fresh(), geo: it.edit.geo }, 640)); set({ items: state.items.map((x) => (x.id === it.id ? { ...x, subject } : x)) });
      }
    } catch (e) { console.warn(e); toast('The cut-out tool could not be loaded, so photos stay whole. Check your connection.'); }
  })().finally(() => { cutter = null; set({ cutting: 0 }); }));
}
export function keepWhole(id: number, whole: boolean) { set({ items: state.items.map((x) => (x.id === id ? { ...x, whole } : x)) }); void cutOut(); }

/** Adds photos at the end, or puts the first one in place of another. */
export async function addPhotos(files: File[], replace?: number) {
  if (getState().busy) return; setApp({ busy: true }); let missed = 0;
  try {
    for (const file of replace === undefined ? files : files.slice(0, 1)) {
      try {
        const p = await openPhoto(file), small = scaled(p, 1280), base = { small, wide: p.wide, scale: small.width / p.width }, saved = getState().recents.find((r) => r.fingerprint === p.fingerprint)?.edit ?? null; p.bitmap.close();
        const edit = editFor(saved, lookOf()), item: Item = { ...base, id: nextId++, file, saved, edit, plate: finish(base, edit) };
        set({ items: replace === undefined ? [...state.items, item] : state.items.map((x) => (x.id === replace ? item : x)) });
      } catch (e) { console.warn(e); missed++; }
      await breathe();
    }
  } finally { setApp({ busy: false }); }
  if (missed) toast(missed === 1 ? '1 file could not be opened as a photo' : `${missed} files could not be opened as photos`);
  void cutOut(); void dress(); // the look may have changed while they were opening
}
export function movePhoto(id: number, by: number) { const list = [...state.items], i = list.findIndex((x) => x.id === id), j = i + by; if (i < 0 || j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; set({ items: list }); }
export function removePhoto(id: number) { const before = state.items; set({ items: before.filter((x) => x.id !== id) }); toast('Photo removed', () => { set({ items: before }); void cutOut(); }); }

/** Photos and a song can be dropped together. */
export function takeVideoFiles(files: File[]) {
  const song = files.find((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name)), photos = files.filter((f) => f !== song && !f.type.startsWith('audio/'));
  if (song) void chooseFile(song); if (photos.length) void addPhotos(photos);
}

if (import.meta.env.DEV) Object.assign((window as { lightly?: object }).lightly ?? {}, {
  videoLooks: () => state.items.map((i) => i.edit.presetId),
  videoSubjects: () => state.items.map((i) => i.subject && { box: i.subject.box, touches: i.subject.touches }),
  /** One moment of the video as a picture, `w` across. */
  videoFrame: (t: number, w = 270) => { const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = w; c.height = Math.round((w * HEIGHT) / WIDTH); x.scale(w / WIDTH, w / WIDTH); drawFrame(x, timeline()!, plates(), t); return c; },
});
