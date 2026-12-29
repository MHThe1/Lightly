import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { dragCrop, fitRect, type Handle } from '../engine/geometry';
import type { Geometry } from '../model/edit';
import { change, commit, getEngine, getState, useStore } from './store';

const HANDLES: Exclude<Handle, 'move'>[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function CropFrame({ box }: { box: { x: number; y: number; w: number; h: number } }) {
  const geo = useStore((s) => s.edit.geo), held = useRef<{ handle: Handle; x: number; y: number; from: Geometry } | null>(null), e = getEngine();
  if (!e?.w) return null;
  const r = fitRect(geo, e.w, e.h), put = (from: Geometry, handle: Handle, dx: number, dy: number) => change({ ...getState().edit, geo: dragCrop(from, e.w, e.h, handle, dx, dy) });
  const down = (ev: PointerEvent) => {
    if (ev.button) return;
    held.current = { handle: ((ev.target as HTMLElement).dataset.handle as Handle) ?? 'move', x: ev.clientX, y: ev.clientY, from: geo };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const move = (ev: PointerEvent) => { const h = held.current; if (h) put(h.from, h.handle, (ev.clientX - h.x) / box.w, (ev.clientY - h.y) / box.h); };
  const up = () => { if (held.current) { held.current = null; commit(); } };
  const key = (ev: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!d) return;
    ev.preventDefault(); put(geo, ev.shiftKey ? 'se' : 'move', d[0] * 0.01, d[1] * 0.01); requestAnimationFrame(commit);
  };
  return (
    <div className="crop" role="group" tabIndex={0} aria-label="Crop. Arrow keys move it, Shift and arrow keys resize it."
      style={{ left: box.x + r.x * box.w, top: box.y + r.y * box.h, width: r.w * box.w, height: r.h * box.h }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      {HANDLES.map((h) => <i key={h} data-handle={h} />)}
    </div>
  );
}
