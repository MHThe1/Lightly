import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Recent } from '../photo/recents';
import { AdjustPanel } from './AdjustPanel';
import { CropPanel } from './CropPanel';
import { useMedia } from './hooks';
import { Dots, Icon } from './icons';
import { Library } from './Library';
import { Menu } from './Menu';
import { PresetsPanel } from './PresetsPanel';
import { Sheets } from './Sheets';
import { Stage } from './Stage';
import { canCopy, copyEdits, getState, importPresets, openFile, openMenu, pasteEdits, redo, reopen, resetAll, saveAsPreset, set, showLibrary, takeFiles, undo, useStore, type Tab } from './store';

const VideoMaker = lazy(() => import('../video/VideoMaker'));
const TABS: [Tab, string][] = [['presets', 'Presets'], ['adjust', 'Adjust'], ['crop', 'Crop']];

function Header({ onOpen, onImport }: { onOpen: () => void; onImport: () => void }) {
  const photo = useStore((s) => s.photo), canUndo = useStore((s) => s.canUndo), canRedo = useStore((s) => s.canRedo), comparing = useStore((s) => s.comparing);
  const more = (el: HTMLElement) => {
    const r = el.getBoundingClientRect(), changed = canCopy();
    openMenu([
      { label: 'Open photo', run: onOpen }, { label: 'Copy edits', run: copyEdits, disabled: !changed }, { label: 'Paste edits', run: pasteEdits, disabled: !getState().clipboard },
      { label: 'Save as preset', run: saveAsPreset, disabled: !changed }, { label: 'Import from Lightroom', run: onImport }, { label: 'Reset all', run: resetAll },
    ], r.right - 220, r.bottom + 6);
  };
  const compare = (comparing: boolean) => () => { if (getState().comparing !== comparing) set({ comparing }); };
  const key = (on: boolean) => (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); compare(on)(); } };
  return (
    <header>
      <button className="round" aria-label="Library" onClick={showLibrary}><Icon name="back" /></button>
      <h1>{photo?.name}</h1>
      <button className="round" aria-label="Undo" disabled={!canUndo} onClick={undo}><Icon name="undo" /></button>
      <button className="round" aria-label="Redo" disabled={!canRedo} onClick={redo}><Icon name="redo" /></button>
      <button className="round" aria-label="Hold to see the original" aria-pressed={comparing} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); compare(true)(); }} onPointerUp={compare(false)} onPointerCancel={compare(false)} onKeyDown={key(true)} onKeyUp={key(false)} onBlur={compare(false)} onContextMenu={(e) => e.preventDefault()}><Icon name="compare" /></button>
      <button className="round" aria-label="More" aria-haspopup="menu" onClick={(e) => more(e.currentTarget)}><Dots /></button>
      <button className="primary" onClick={() => set({ sheet: { kind: 'save' } })}>Save</button>
    </header>
  );
}

function Tabs({ onImport }: { onImport: () => void }) {
  const tab = useStore((s) => s.tab), box = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (!d) return; const i = (TABS.findIndex((t) => t[0] === tab) + d) % 3; set({ tab: TABS[i][0], preview: null }); (box.current!.children[i] as HTMLElement).focus(); };
  return (
    <aside className="side">
      <div className="tabs" role="tablist" aria-label="Tools" ref={box} onKeyDown={key}>
        {TABS.map(([k, name]) => <button key={k} role="tab" aria-selected={k === tab} tabIndex={k === tab ? 0 : -1} onClick={() => set({ tab: k, preview: null })}>{name}</button>)}
      </div>
      {tab === 'presets' ? <PresetsPanel onImport={onImport} /> : tab === 'adjust' ? <AdjustPanel /> : <CropPanel />}
    </aside>
  );
}

export function App() {
  const view = useStore((s) => s.view), toast = useStore((s) => s.toast), busy = useStore((s) => s.busy), unsupported = useStore((s) => s.unsupported), fine = useMedia('(pointer: fine)');
  const photoInput = useRef<HTMLInputElement>(null), presetInput = useRef<HTMLInputElement>(null), expected = useRef<Recent | undefined>(undefined), [dropping, setDropping] = useState(false);
  const openPhoto = (r?: Recent) => { expected.current = r; photoInput.current!.click(); }, openPresets = () => presetInput.current!.click();
  useEffect(() => {
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setDropping(true); } }, leave = (e: DragEvent) => { if (!e.relatedTarget) setDropping(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setDropping(false); void takeFiles([...(e.dataTransfer?.files ?? [])]); };
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) void takeFiles(f); };
    const key = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || (e.target as HTMLElement).matches('input[type=text]') || getState().view !== 'editor' || getState().sheet) return;
      const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); (e.shiftKey ? redo : undo)(); } else if (k === 'y') { e.preventDefault(); redo(); } else if (k === 's') { e.preventDefault(); set({ sheet: { kind: 'save' } }); }
    };
    addEventListener('dragover', over); addEventListener('dragleave', leave); addEventListener('drop', drop); addEventListener('paste', paste); addEventListener('keydown', key);
    return () => { removeEventListener('dragover', over); removeEventListener('dragleave', leave); removeEventListener('drop', drop); removeEventListener('paste', paste); removeEventListener('keydown', key); };
  }, []);
  if (unsupported) return <main className="welcome"><h1>Lightly</h1><p>This browser can't run the editor because WebGL 2 is missing or turned off. A current version of Safari, Chrome, Edge or Firefox will work.</p></main>;
  return (
    <>
      {view === 'editor' ? <main className="editor"><Header onOpen={() => openPhoto()} onImport={openPresets} /><Stage /><Tabs onImport={openPresets} /></main>
        : view === 'video' ? <Suspense><VideoMaker /></Suspense> : <Library onOpen={() => openPhoto()} onReopen={(r) => reopen(r, () => openPhoto(r))} />}
      {/* phones hide files whose type they don't know, so the filter is only used on computers */}
      <input id="photo-file" ref={photoInput} type="file" accept="image/*,.heic,.heif" hidden onChange={(e) => { const f = e.target.files?.[0], r = expected.current; expected.current = undefined; e.target.value = ''; if (f) void openFile(f, r); }} />
      <input id="preset-file" ref={presetInput} type="file" multiple accept={fine ? '.xmp,.lrtemplate,.dng,.zip' : undefined} hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void importPresets(f); }} />
      {dropping && <div className="dropping">{view === 'video' ? 'Drop photos or a song' : 'Drop a photo or Lightroom presets'}</div>}
      <div className={`toast${toast ? ' on' : busy ? ' on wait' : ''}`} role="status">{toast?.text ?? (busy ? 'Opening…' : '')}{toast?.undo && <button onClick={() => { const { undo } = toast; set({ toast: null }); undo!(); }}>Undo</button>}</div>
      <Menu /><Sheets />
    </>
  );
}
