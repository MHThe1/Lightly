import type { Edit } from '../model/edit';
import { loadAll, update } from './storage';

/** What is remembered about a photo: the edit and a small preview, never the photo itself. */
export interface Recent { fingerprint: string; name: string; edit: Edit; /** Follows a moment after the edit. */ preview?: Blob; at: number }
const LIMIT = 100, key = (fingerprint: string) => `photo:${fingerprint}`;

// One record per photo, so saving an edit never rewrites the others.
export const recents = {
  load: async () => (await loadAll<Recent>('photo:')).sort((a, b) => b.at - a.at).slice(0, LIMIT),
  put: (r: Recent) => update<Recent>(key(r.fingerprint), (old) => ({ ...r, preview: r.preview ?? old?.preview })),
  remove: (fingerprint: string) => update(key(fingerprint), () => undefined),
  /** Adds or replaces a photo in the list, newest first, and says which ones no longer fit. */
  place: (list: Recent[], r: Recent): [kept: Recent[], dropped: Recent[]] => { const all = [r, ...list.filter((x) => x.fingerprint !== r.fingerprint)].sort((a, b) => b.at - a.at); return [all.slice(0, LIMIT), all.slice(LIMIT)]; },
};
