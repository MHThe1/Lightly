import { useSyncExternalStore } from 'react';
import { Engine, Unsupported } from '../engine/engine';
import { cropSize } from '../engine/geometry';
import { deliver } from '../engine/save';
import type { Preset } from '../lightroom/convert';
import { exportZip, fileNames, importFiles, isPresetFile, type ImportResult } from '../lightroom/files';
import { uuidOf } from '../lightroom/convert';
import { writeXmp } from '../lightroom/xmp';
import { autoSettings } from '../model/auto';
import { applyPreset, fresh, History, isUntouched, resolve, setScalar, type Edit } from '../model/edit';
import { DEFAULTS, same, type ScalarKey, type Settings } from '../model/settings';
import { openPhoto as decode, scaled, type Photo } from '../photo/open';
import { recents, type Recent } from '../photo/recents';
import { COLLECTIONS, type Collection } from '../presets';
import { keepFavorites, keepMine, loadFavorites, loadMine, merge } from '../presets/mine';

export type Tab = 'presets' | 'adjust' | 'crop';
export type Sheet = { kind: 'save' } | { kind: 'name'; title: string; value: string; action: string; done: (name: string) => void } | { kind: 'imported'; result: ImportResult } | null;
export interface MenuItem { label: string; run: () => void; disabled?: boolean }

interface State {
  view: 'library' | 'editor'; tab: Tab;
  photo: Photo | null; edit: Edit; canUndo: boolean; canRedo: boolean;
  /** A look being hovered, not chosen. */
  preview: Preset | null;
  comparing: boolean;
  collection: string; mine: Preset[]; favorites: string[]; recents: Recent[];
  clipboard: Pick<Edit, 'presetId' | 'base' | 'strength' | 'own'> | null;
  toast: { text: string; id: number } | null; sheet: Sheet;
  menu: { items: MenuItem[]; x: number; y: number } | null;
  busy: boolean; unsupported: boolean;
}

let state: State = {
  view: 'library', tab: 'presets', photo: null, edit: fresh(), canUndo: false, canRedo: false, preview: null, comparing: false,
  collection: 'Brilliant', mine: [], favorites: [], recents: [], clipboard: null, toast: null, sheet: null, menu: null, busy: false, unsupported: false,
};
const listeners = new Set<() => void>();
export const getState = () => state;
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function set(patch: Partial<State>) { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); }
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state));

// ---------- the picture ----------
export const canvas = document.createElement('canvas');
let engine: Engine | null = null;
export function getEngine(): Engine | null {
  if (!engine && !state.unsupported) {
    try { engine = new Engine(canvas); engine.onRestore = () => set({}); }
    catch (e) { if (!(e instanceof Unsupported)) console.error(e); set({ unsupported: true }); }
  }
  return engine;
}
/** What the stage shows: the original while comparing, a hovered look, or the edit. */
export const shownSettings = (s: State = state): Settings => (s.comparing ? DEFAULTS : resolve(s.preview ? applyPreset(s.edit, s.preview) : s.edit));

let toastId = 0, toastTimer: ReturnType<typeof setTimeout>;
export function toast(text: string) { clearTimeout(toastTimer); set({ toast: { text, id: ++toastId } }); toastTimer = setTimeout(() => set({ toast: null }), Math.max(1400, text.length * 60)); }

// ---------- editing ----------
let history = new History(state.edit);
const sync = () => ({ canUndo: history.canUndo, canRedo: history.canRedo });
/** Changes the edit without adding an undo step. Call commit when the gesture ends. */
export const change = (edit: Edit) => set({ edit });
export function commit() { history.push(state.edit); set(sync()); remember(); }
export const apply = (edit: Edit) => { change(edit); commit(); };
export function undo() { const e = history.undo(); if (e) { set({ edit: e, ...sync() }); remember(); } }
export function redo() { const e = history.redo(); if (e) { set({ edit: e, ...sync() }); remember(); } }
export const setValue = (key: ScalarKey, v: number) => change(setScalar(state.edit, key, v));

export function choose(p: Preset) {
  const off = state.edit.presetId === p.id && state.edit.strength > 0;
  set({ preview: null }); apply(applyPreset(state.edit, off ? null : p)); toast(off ? 'Original' : p.name);
}
export function auto() {
  const e = getEngine(); if (!e) return;
  let edit = state.edit;
  for (const [k, v] of Object.entries(autoSettings(e.pixels(DEFAULTS, edit.geo, 120, 80)))) edit = setScalar(edit, k as ScalarKey, v);
  apply(edit); toast('Auto');
}
export const copyEdits = () => { const { presetId, base, strength, own } = state.edit; set({ clipboard: { presetId, base, strength, own } }); toast('Edits copied'); };
export const pasteEdits = () => { if (state.clipboard) { apply({ ...state.clipboard, geo: state.edit.geo }); toast('Edits pasted'); } };
export const resetAll = () => { apply(fresh()); toast('Original'); };

// ---------- photos ----------
/** Photos opened since the page loaded can be reopened without choosing the file again. */
const session = new Map<string, File>();
let dirty = false, timer: ReturnType<typeof setTimeout>;

async function rememberNow() {
  clearTimeout(timer);
  const { photo, edit } = state, e = getEngine(); if (!dirty || !photo || !e) return;
  dirty = false;
  const pic = e.picture(resolve(edit), edit.geo, 640), c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height;
  c.getContext('2d', { colorSpace: pic.colorSpace })!.putImageData(pic, 0, 0);
  const preview = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82));
  if (preview) set({ recents: await recents.put({ fingerprint: photo.fingerprint, name: photo.name, edit, preview, at: Date.now() }) });
}
function remember() { dirty = true; clearTimeout(timer); timer = setTimeout(rememberNow, 900); }
addEventListener('visibilitychange', () => { if (document.hidden) void rememberNow(); });

export async function openFile(file: File, expected?: Recent): Promise<void> {
  if (state.busy) return;
  set({ busy: true });
  try {
    await rememberNow();
    const photo = await decode(file);
    if (expected && photo.fingerprint !== expected.fingerprint) { photo.bitmap.close(); toast(`That is a different photo. Choose “${expected.name}”.`); return; }
    const e = getEngine(); if (!e) return;
    e.setImage(scaled(photo, Math.min(e.maxTexture, matchMedia('(pointer: coarse)').matches ? 3072 : 4096)), photo.wide);
    state.photo?.bitmap.close(); session.set(photo.fingerprint, file);
    const edit = recents.find(photo.fingerprint) ?? fresh();
    history = new History(edit); dirty = false;
    set({ photo, edit, view: 'editor', preview: null, comparing: false, ...sync() });
    remember();
  } catch (err) { toast((err as Error).name === 'CannotRead' ? (err as Error).message : 'This photo is too large for this device'); }
  finally { set({ busy: false }); }
}
export function reopen(r: Recent, ask: () => void) {
  if (state.photo?.fingerprint === r.fingerprint) return set({ view: 'editor' });
  const file = session.get(r.fingerprint); if (file) void openFile(file); else ask();
}
export function showLibrary() { set({ view: 'library', preview: null }); void rememberNow(); }
export const forget = async (r: Recent) => { if (state.photo?.fingerprint === r.fingerprint) { dirty = false; clearTimeout(timer); } set({ recents: await recents.remove(r.fingerprint) }); };

// ---------- presets ----------
/** Yours come after the built-in ones, one collection for each Lightroom group. */
export function collections(s: Pick<State, 'mine' | 'favorites'>): (Collection & { key: string; own: boolean })[] {
  const built = COLLECTIONS.map((c) => ({ ...c, key: c.name, own: false }));
  const own = [...new Set(s.mine.map((p) => p.group))].map((g) => ({ name: g, key: `mine:${g}`, own: true, presets: s.mine.filter((p) => p.group === g) }));
  const all = [...built, ...own], byId = new Map(all.flatMap((c) => c.presets).map((p) => [p.id, p]));
  const favorites = s.favorites.flatMap((id) => byId.get(id) ?? []);
  return favorites.length ? [{ name: 'Favorites', key: 'favorites', own: false, presets: favorites }, ...all] : all;
}
const setMine = (mine: Preset[]) => { set({ mine }); void keepMine(mine); };
export function toggleFavorite(id: string) { const f = state.favorites, next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; set({ favorites: next }); void keepFavorites(next); }
export function saveAsPreset() {
  const settings = Object.fromEntries(Object.entries(resolve(state.edit)).filter(([k, v]) => !same(v, DEFAULTS[k as keyof Settings]))) as Partial<Settings>;
  const n = state.mine.filter((p) => p.group === 'My presets').length + 1;
  set({ sheet: { kind: 'name', title: 'Save as preset', value: `My look ${n}`, action: 'Save preset', done: (name) => {
    const p: Preset = { id: uuidOf(crypto.randomUUID()), name, group: 'My presets', settings };
    setMine([...state.mine, p]); set({ tab: 'presets', collection: 'mine:My presets' }); toast('Saved to My presets');
  } } });
}
export const renamePreset = (p: Preset) => set({ sheet: { kind: 'name', title: 'Rename preset', value: p.name, action: 'Rename', done: (name) => setMine(state.mine.map((x) => (x.id === p.id ? { ...x, name } : x))) } });
export const deletePresets = (list: Preset[]) => { const ids = new Set(list.map((p) => p.id)); setMine(state.mine.filter((p) => !ids.has(p.id))); };

export async function importPresets(files: File[]) {
  set({ busy: true });
  const result = await importFiles(files); set({ busy: false });
  const added = result.added.map((r) => r.preset);
  if (added.length) { setMine(merge(state.mine, added)); set({ tab: 'presets', collection: `mine:${added[0].group}` }); }
  set({ sheet: { kind: 'imported', result } });
}
export async function exportPresets(list: Preset[], name: string) {
  const ready = list.map((p) => (COLLECTIONS.some((c) => c.presets.includes(p)) ? { ...p, group: `Lightly ${p.group}` } : p));
  const files = ready.length === 1 || matchMedia('(pointer: coarse)').matches
    ? fileNames(ready).map((n, i) => new File([writeXmp(ready[i])], n, { type: 'application/rdf+xml' }))
    : [new File([exportZip(ready)], `${name}.zip`, { type: 'application/zip' })];
  if ((await deliver(files)) === 'saved') toast(ready.length === 1 ? 'Preset exported' : `${ready.length} presets exported`);
}

/** Photos and presets can be dropped or chosen together. */
export async function takeFiles(files: File[]) {
  const presets = files.filter((f) => isPresetFile(f.name)), photo = files.find((f) => !isPresetFile(f.name));
  if (presets.length) await importPresets(presets);
  if (photo) await openFile(photo);
}

export function openMenu(items: (MenuItem | false)[], x: number, y: number) { set({ menu: { items: items.filter((i) => !!i), x, y } }); }
export const canCopy = () => !isUntouched({ ...state.edit });

export async function start() {
  const [mine, favorites, list] = await Promise.all([loadMine(), loadFavorites(), recents.load()]);
  set({ mine, favorites, recents: list });
}

if (import.meta.env.DEV) Object.assign(window, { lightly: { picture: () => { const e = getEngine()!, g = state.edit.geo, d = e.picture(shownSettings(), g, 240); return `${cropSize(g, e.w, e.h)}:${d.data.reduce((h, v) => Math.imul(h ^ v, 16777619), 7)}`; } } });
