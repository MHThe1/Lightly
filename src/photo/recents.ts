import type { Edit } from '../model/edit';
import { keep, load } from './storage';

/** What is remembered about a photo: the edit and a small preview, never the photo itself. */
export interface Recent { fingerprint: string; name: string; edit: Edit; preview: Blob; at: number }
const LIMIT = 100;

let list: Recent[] = [];
const save = async (next: Recent[]) => { list = next; await keep('recents', next); return next; };
export const recents = {
  load: async () => (list = await load<Recent[]>('recents', [])),
  put: (r: Recent) => save([r, ...list.filter((x) => x.fingerprint !== r.fingerprint)].slice(0, LIMIT)),
  remove: (fingerprint: string) => save(list.filter((x) => x.fingerprint !== fingerprint)),
  find: (fingerprint: string): Edit | null => list.find((x) => x.fingerprint === fingerprint)?.edit ?? null,
};
