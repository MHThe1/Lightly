import { createStore, get, set, type UseStore } from 'idb-keyval';

// Everything saved here stays in this browser. If the browser refuses storage, memory stands in until the tab closes.
const memory = new Map<string, unknown>();
let store: UseStore | null | undefined;
const db = () => { if (store === undefined) { try { store = createStore('lightly', 'data'); } catch { store = null; } } return store; };

export async function load<T>(key: string, fallback: T): Promise<T> {
  try { const s = db(); if (s) return (await get<T>(key, s)) ?? fallback; } catch { store = null; }
  return (memory.get(key) as T) ?? fallback;
}
export async function keep(key: string, value: unknown): Promise<void> {
  memory.set(key, value);
  try { const s = db(); if (s) await set(key, value, s); } catch { store = null; }
}
