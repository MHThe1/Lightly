import { createStore, promisifyRequest, type UseStore } from 'idb-keyval';

// Everything saved here stays in this browser. Each write reads what is stored and changes it in one step,
// so two open tabs add to each other's work instead of replacing it.
type Change = (old: any) => unknown;
let store: UseStore | undefined, queue: Promise<unknown> = Promise.resolve();
/** Changes that have not reached the disk. They are tried again with the next write, and until then this tab still sees them. */
const waiting = new Map<string, Change>();
const db = () => (store ??= createStore('lightly', 'data'));
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('lightly');

const change = (s: UseStore, key: string, fn: Change) => s('readwrite', (all) => new Promise<unknown>((resolve, reject) => {
  const read = all.get(key); read.onerror = () => reject(read.error);
  read.onsuccess = () => {
    try { const next = fn(read.result); if (next === undefined) all.delete(key); else all.put(next, key); resolve(promisifyRequest(all.transaction)); }
    catch (e) { reject(e); }
  };
}));

/** Changes one record; returning undefined removes it. Resolves to false when the browser would not keep it. */
export function update<T>(key: string, fn: (old: T | undefined) => T | undefined): Promise<boolean> {
  const run = async () => {
    const before = waiting.get(key); waiting.set(key, before ? (old) => fn(before(old) as T) : (fn as Change));
    for (let tries = 0; tries < 2; tries++) {
      try { const s = db(); for (const [k, f] of waiting) { await change(s, k, f); waiting.delete(k); } channel?.postMessage(null); return true; }
      catch { store = undefined; } // Safari can drop the connection, so the second try opens a new one
    }
    return false;
  };
  const done = queue.then(run); queue = done; return done;
}
export async function load<T>(key: string, fallback: T): Promise<T> {
  await queue; // never read around a write that is still on its way
  let value: unknown;
  try { value = await db()('readonly', (all) => promisifyRequest(all.get(key))); } catch { store = undefined; }
  return ((waiting.has(key) ? waiting.get(key)!(value) : value) as T | undefined) ?? fallback;
}
/** Every record whose key starts with `prefix`. */
export async function loadAll<T>(prefix: string): Promise<T[]> {
  await queue;
  const found = new Map<string, unknown>();
  try {
    const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
    const [keys, values] = await db()('readonly', (all) => Promise.all([promisifyRequest(all.getAllKeys(range)), promisifyRequest(all.getAll(range))]));
    keys.forEach((k, i) => found.set(String(k), values[i]));
  } catch { store = undefined; }
  for (const [k, f] of waiting) if (k.startsWith(prefix)) found.set(k, f(found.get(k)));
  return [...found.values()].filter((v) => v !== undefined) as T[];
}
/** Calls back when another tab has saved something. */
export function onOtherTab(fn: () => void) { let timer: ReturnType<typeof setTimeout>; channel?.addEventListener('message', () => { clearTimeout(timer); timer = setTimeout(fn, 200); }); }
