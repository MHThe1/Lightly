import { useEffect, useRef } from 'react';
import type { Preset } from '../lightroom/convert';
import { applyPreset, fresh, resolve } from '../model/edit';
import { FULL } from '../model/edit';
import { Chips } from './controls/Chips';
import { Slider } from './controls/Slider';
import { useContextMenu } from './hooks';
import { change, choose, collections, commit, deletePresets, exportPresets, getEngine, getState, openMenu, renamePreset, set, toggleFavorite, useStore, type MenuItem } from './store';

// thumbnails are drawn a few at a time so that scrolling stays smooth
const queue = new Map<HTMLCanvasElement, Preset>(); let running = 0;
function work() {
  running = 0; const e = getEngine(), t0 = performance.now(); if (!e?.w) return;
  for (const [c, p] of queue) {
    queue.delete(c); if (!c.isConnected) continue;
    const g = { ...getState().edit.geo, ratio: null, rect: FULL, angle: 0 }, k = Math.min(2, devicePixelRatio || 1), w = Math.round((c.clientWidth || 84) * k), h = Math.round((c.clientHeight || 84) * k);
    const [pw, ph] = g.rot % 2 ? [e.h, e.w] : [e.w, e.h], r = w / h / (pw / ph), rw = Math.min(1, r), rh = Math.min(1, 1 / r);
    const pic = e.pixels(resolve(applyPreset(fresh(), p)), { ...g, rect: { x: (1 - rw) / 2, y: (1 - rh) / 2, w: rw, h: rh } }, w, h);
    c.width = w; c.height = h; c.getContext('2d', { colorSpace: pic.colorSpace })!.putImageData(pic, 0, 0);
    if (performance.now() - t0 > 10) break;
  }
  if (queue.size) running = requestAnimationFrame(work);
}
const draw = (c: HTMLCanvasElement, p: Preset) => { queue.set(c, p); running ||= requestAnimationFrame(work); };

function Look({ preset }: { preset: Preset }) {
  const ref = useRef<HTMLCanvasElement>(null), photo = useStore((s) => s.photo), turned = useStore((s) => `${s.edit.geo.rot}${s.edit.geo.flip}`), on = useStore((s) => s.edit.presetId === preset.id);
  useEffect(() => {
    const c = ref.current!; const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); draw(c, preset); } }, { rootMargin: '200px' });
    seen.observe(c); return () => { seen.disconnect(); queue.delete(c); };
  }, [preset, photo, turned]);
  const menu = useContextMenu((x, y) => {
    const s = getState(), own = s.mine.some((p) => p.id === preset.id);
    openMenu([
      { label: s.favorites.includes(preset.id) ? 'Remove from favorites' : 'Add to favorites', run: () => toggleFavorite(preset.id) },
      { label: 'Export to Lightroom', run: () => void exportPresets([preset], preset.name) },
      own && { label: 'Rename', run: () => renamePreset(preset) }, own && { label: 'Delete', run: () => deletePresets([preset]) },
    ], x, y);
  });
  return (
    <button className="look" aria-pressed={on} {...menu} onClick={() => choose(preset)}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') set({ preview: preset }); }} onPointerLeave={() => { if (getState().preview) set({ preview: null }); }}>
      <canvas ref={ref} aria-hidden="true" /><span>{preset.name}</span>
    </button>
  );
}

function useCollectionMenu({ keyName }: { keyName: string }) {
  const c = () => collections(getState()).find((x) => x.key === keyName);
  return useContextMenu((x, y) => {
    const col = c(); if (!col) return;
    const items: (MenuItem | false)[] = [{ label: 'Export to Lightroom', run: () => void exportPresets(col.presets, col.name) }, col.own && { label: 'Delete collection', run: () => deletePresets(col.presets) }];
    openMenu(items, x, y);
  });
}

export function PresetsPanel({ onImport }: { onImport: () => void }) {
  const mine = useStore((s) => s.mine), favorites = useStore((s) => s.favorites), key = useStore((s) => s.collection), edit = useStore((s) => s.edit);
  const all = collections({ mine, favorites }), current = all.find((c) => c.key === key) ?? all.find((c) => c.key === 'Brilliant')!;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { const l = list.current, on = l?.querySelector<HTMLElement>('[aria-pressed=true]'); if (l) l.scrollTo({ top: 0, left: on ? on.offsetLeft - l.clientWidth / 2 + on.offsetWidth / 2 : 0, behavior: 'instant' }); }, [current.key]);
  return (
    <div className="panel presets-panel">
      <CollectionChips all={all} value={current.key} onImport={onImport} />
      <div className="looks" ref={list}>{current.presets.map((p) => <Look key={p.id} preset={p} />)}</div>
      <div className="strength" style={{ visibility: edit.presetId ? 'visible' : 'hidden' }}>
        <Slider label="Strength" min={0} max={100} rest={0} value={Math.round(edit.strength)} onChange={(strength) => change({ ...edit, strength })} onCommit={commit} />
      </div>
    </div>
  );
}
function CollectionChips({ all, value, onImport }: { all: ReturnType<typeof collections>; value: string; onImport: () => void }) {
  return (
    <Chips label="Collections" value={value} onPick={(collection) => set({ collection })} items={all} menuFor={useCollectionMenu}>
      <button className="import" onClick={onImport}>Import from Lightroom</button>
    </Chips>
  );
}
