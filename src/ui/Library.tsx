import { useEffect, useMemo } from 'react';
import type { Recent } from '../photo/recents';
import { useContextMenu } from './hooks';
import { forget, openFile, openMenu, set, useStore } from './store';

const makeVideo = () => set({ view: 'video' });

export function Library({ onOpen, onReopen }: { onOpen: () => void; onReopen: (r: Recent) => void }) {
  const list = useStore((s) => s.recents);
  const sample = async () => { const r = await fetch('/sample.jpg'); await openFile(new File([await r.blob()], 'Lake.jpg', { type: 'image/jpeg' })); };
  if (!list.length) return (
    <main className="welcome">
      <h1>Lightly</h1>
      <p>Make any photo look brilliant. Your photos never leave this device.</p>
      <button className="primary big" onClick={onOpen}>Open photo</button>
      <button className="quiet" onClick={() => void sample()}>Try a sample</button>
      <button className="quiet" onClick={makeVideo}>Make a video</button>
    </main>
  );
  return (
    <main className="library">
      <header><h1>Library</h1><button className="pill" onClick={makeVideo}>Make a video</button><button className="primary" onClick={onOpen}>Open photo</button></header>
      <div className="grid">{list.map((r) => <Tile key={r.fingerprint} recent={r} open={() => onReopen(r)} />)}</div>
      <p className="note">Lightly keeps your edits and a small preview. The photos themselves stay where they are.</p>
    </main>
  );
}
function Tile({ recent, open }: { recent: Recent; open: () => void }) {
  const url = useMemo(() => recent.preview && URL.createObjectURL(recent.preview), [recent.preview]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const menu = useContextMenu((x, y) => openMenu([{ label: 'Open', run: open }, { label: 'Remove', run: () => forget(recent) }], x, y));
  return <button className="tile" onClick={open} {...menu}>{url ? <img src={url} alt={recent.name} draggable={false} /> : recent.name}</button>;
}
