import type { Preset } from '../lightroom/convert';
import { keep, load } from '../photo/storage';

export const loadMine = () => load<Preset[]>('presets', []);
export const loadFavorites = () => load<string[]>('favorites', []);
export const keepMine = (list: Preset[]) => keep('presets', list);
export const keepFavorites = (list: string[]) => keep('favorites', list);

/** Adds presets, replacing any with the same id so that importing twice makes no copies. */
export function merge(list: Preset[], added: Preset[]): Preset[] {
  const fresh = new Map(added.map((p) => [p.id, p]));
  const kept = list.map((p) => { const n = fresh.get(p.id); fresh.delete(p.id); return n ?? p; });
  return [...kept, ...fresh.values()];
}
