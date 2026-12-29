import type { Preset } from '../lightroom/convert';
import { load, update } from '../photo/storage';

type Edits<T> = (list: T[]) => T[];
export const loadMine = () => load<Preset[]>('presets', []);
export const loadFavorites = () => load<string[]>('favorites', []);
export const changeMine = (fn: Edits<Preset>) => {
  void navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear them when space runs low
  return update<Preset[]>('presets', (old) => fn(old ?? []));
};
export const changeFavorites = (fn: Edits<string>) => update<string[]>('favorites', (old) => fn(old ?? []));

/** Adds presets, replacing any with the same id so that importing twice makes no copies. */
export function merge(list: Preset[], added: Preset[]): Preset[] {
  const fresh = new Map(added.map((p) => [p.id, p]));
  const kept = list.map((p) => { const n = fresh.get(p.id); fresh.delete(p.id); return n ?? p; });
  return [...kept, ...fresh.values()];
}
/** Puts deleted presets back where they were, leaving everything done since as it is. */
export function putBack(list: Preset[], deleted: Preset[], before: Preset[]): Preset[] {
  const now = new Map(list.map((p) => [p.id, p])), gone = new Set(deleted.map((p) => p.id)), old = new Set(before.map((p) => p.id));
  return [...before.flatMap((p) => now.get(p.id) ?? (gone.has(p.id) ? p : [])), ...list.filter((p) => !old.has(p.id))];
}
