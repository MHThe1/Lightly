import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { deliver, renderFull, savedSize, type Saved } from '../engine/save';
import type { ImportResult } from '../lightroom/files';
import { set, toast, useStore, type Sheet } from './store';

const close = () => set({ sheet: null });

export function Dialog({ title, children, onSubmit, onClose = close }: { title: string; children: ReactNode; onSubmit: () => void; onClose?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(); };
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <form onSubmit={submit}><h2>{title}</h2>{children}</form>
    </dialog>
  );
}

const SIZES: [string, number | null][] = [['Full', null], ['Large', 2048], ['Social', 1080]];
function SaveSheet() {
  const photo = useStore((s) => s.photo)!, edit = useStore((s) => s.edit), [size, setSize] = useState<number | null>(null), [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<{ file: File; saved: Saved } | null>(null), [problem, setProblem] = useState(''), [w, h] = savedSize(photo, edit, size), stop = useRef(new AbortController());
  useEffect(() => () => stop.current.abort(), []);
  const go = async () => {
    const { signal } = stop.current; if (busy) return;
    setBusy(true); setProblem('');
    try {
      let r = ready;
      if (!r) { const saved = await renderFull(photo, edit, size, signal); r = { saved, file: new File([saved.blob], `${photo.name.replace(/[<>:"/\\|?*]/g, '')} - Lightly.jpg`, { type: 'image/jpeg' }) }; }
      const how = await deliver([r.file]); if (signal.aborted) return;
      if (how === 'saved') { close(); toast(r.saved.reduced ? `Saved at ${r.saved.width} × ${r.saved.height}, the most this device can handle` : 'Saved'); return; }
      setReady(r);
    } catch { if (signal.aborted) return; setProblem('This photo could not be saved. Try a smaller size.'); }
    setBusy(false);
  };
  return (
    <Dialog title="Save" onSubmit={() => void go()}>
      <fieldset className="segments" disabled={busy}>
        <legend className="hidden">Size</legend>
        {SIZES.map(([name, v]) => <label key={name}><input type="radio" name="size" checked={v === size} onChange={() => { setSize(v); setReady(null); }} /><span>{name}</span></label>)}
      </fieldset>
      <p aria-live="polite">{problem || <>JPEG, <span>{`${w} × ${h}`}</span>. Your original stays untouched.</>}</p>
      <div className="end"><button type="button" onClick={close}>Cancel</button><button className="primary" autoFocus disabled={busy}>{busy ? 'Saving…' : ready ? 'Share photo' : 'Save photo'}</button></div>
    </Dialog>
  );
}

function NameSheet({ sheet }: { sheet: Extract<Sheet, { kind: 'name' }> }) {
  const [name, setName] = useState(sheet.value);
  return (
    <Dialog title={sheet.title} onSubmit={() => { const n = name.trim(); if (n) { close(); sheet.done(n); } }}>
      <input type="text" aria-label="Preset name" value={name} maxLength={60} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />
      <div className="end"><button type="button" onClick={close}>Cancel</button><button className="primary" disabled={!name.trim()}>{sheet.action}</button></div>
    </Dialog>
  );
}

const SENTENCES: Record<string, (n: number) => string> = {
  'Adobe profile': (n) => (n === 1 ? '1 uses an Adobe profile, so it will look a little different.' : `${n} use an Adobe profile, so they will look a little different.`),
  Masks: (n) => `${n} ${n === 1 ? 'uses' : 'use'} masks, which Lightly leaves out.`,
  Healing: (n) => `${n} ${n === 1 ? 'uses' : 'use'} healing, which Lightly leaves out.`,
  'Lens corrections': (n) => `${n} ${n === 1 ? 'uses' : 'use'} lens corrections, which Lightly leaves out.`,
  'Point color': (n) => `${n} ${n === 1 ? 'uses' : 'use'} point color, which Lightly leaves out.`,
  'Fixed white balance': (n) => `${n} ${n === 1 ? 'sets' : 'set'} a fixed white balance meant for RAW photos, which is left out.`,
  'Made for an old Lightroom version': (n) => `${n} ${n === 1 ? 'was' : 'were'} made for an old Lightroom version and converted as closely as possible.`,
};
function Imported({ result: { added, failed } }: { result: ImportResult }) {
  const counts = new Map<string, number>(); for (const r of added) for (const n of r.notShown) counts.set(n, (counts.get(n) ?? 0) + 1);
  const title = added.length ? `${added.length} preset${added.length === 1 ? '' : 's'} added` : 'No presets added', shown = failed.slice(0, 5);
  return (
    <Dialog title={title} onSubmit={close}>
      {counts.size > 0 && <div>{[...counts].map(([k, n]) => <p key={k}>{SENTENCES[k]?.(n) ?? `${k}: ${n}`}</p>)}</div>}
      {failed.length > 0 && <div><p>Could not be read:</p>{shown.map((f, i) => <p key={i}>{f.file}. {f.reason}.</p>)}{failed.length > 5 && <p>and {failed.length - 5} more</p>}</div>}
      {!added.length && !failed.length && <p>Choose .xmp, .lrtemplate or .dng presets, or a .zip of them.</p>}
      <div className="end"><button className="primary" autoFocus>Done</button></div>
    </Dialog>
  );
}

export function Sheets() {
  const sheet = useStore((s) => s.sheet); if (!sheet) return null;
  return sheet.kind === 'save' ? <SaveSheet /> : sheet.kind === 'name' ? <NameSheet sheet={sheet} /> : <Imported result={sheet.result} />;
}
