import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { curveLut } from '../../model/curve';
import { clamp, type Curves, type Point } from '../../model/settings';

const CHANNELS = [['all', 'All', '#f5f5f7'], ['r', 'Red', '#e5484d'], ['g', 'Green', '#4cb35a'], ['b', 'Blue', '#4a7be8']] as const;
const MAX_POINTS = 16, GAP = 4;

export function Curve({ value, onChange, onCommit }: { value: Curves; onChange: (c: Curves) => void; onCommit: () => void }) {
  const [channel, setChannel] = useState<keyof Curves>('all'), box = useRef<HTMLDivElement>(null), held = useRef<number | null>(null);
  const points = value[channel], color = CHANNELS.find((c) => c[0] === channel)![2], lut = curveLut(points);
  const put = (next: Point[]) => onChange({ ...value, [channel]: next });
  const place = (i: number, x: number, y: number) => put(points.map((p, j) => (j !== i ? p : [
    Math.round(clamp(x, i ? points[i - 1][0] + GAP : 0, i < points.length - 1 ? points[i + 1][0] - GAP : 255)), Math.round(clamp(y, 0, 255))] as Point)));
  const where = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 255, (1 - (e.clientY - r.top) / r.height) * 255, r.height] as const; };
  const inner = (i: number) => i > 0 && i < points.length - 1;

  const down = (e: PointerEvent) => {
    const [x, y] = where(e), r = box.current!.getBoundingClientRect(); box.current!.setPointerCapture(e.pointerId);
    const near = points.findIndex((p) => Math.hypot(((p[0] - x) / 255) * r.width, ((p[1] - y) / 255) * r.height) < 22);
    if (near >= 0) { held.current = near; return; }
    if (points.length >= MAX_POINTS) return;
    const i = points.findIndex((p) => p[0] > x); if (i <= 0 || x - points[i - 1][0] < GAP || points[i][0] - x < GAP) return;
    held.current = i; put([...points.slice(0, i), [Math.round(x), Math.round(clamp(y, 0, 255))], ...points.slice(i)]);
  };
  const move = (e: PointerEvent) => {
    const i = held.current; if (i === null || i >= points.length) return;
    const [x, y, height] = where(e), outside = Math.max(-y, y - 255) * (height / 255);
    if (outside > 44 && inner(i)) { held.current = null; put(points.filter((_, j) => j !== i)); } else place(i, x, y);
  };
  const up = () => { held.current = null; onCommit(); };
  const key = (e: KeyboardEvent, i: number) => {
    const n = e.shiftKey ? 10 : 2, d = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, n], ArrowDown: [0, -n] }[e.key];
    if (d) place(i, points[i][0] + d[0], points[i][1] + d[1]);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && inner(i)) put(points.filter((_, j) => j !== i));
    else return;
    e.preventDefault(); requestAnimationFrame(onCommit);
  };
  return (
    <div className="curve-box">
      <div className="swatches left" role="group" aria-label="Curve">
        {CHANNELS.map(([k, name, c]) => <button key={k} aria-label={name} aria-pressed={k === channel} style={{ color: c }} onClick={() => setChannel(k)} />)}
      </div>
      <div className="curve" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onDoubleClick={() => { put([[0, 0], [255, 255]]); onCommit(); }}>
        <svg viewBox="0 0 255 255" preserveAspectRatio="none" aria-hidden="true">
          <path className="grid" d="M64 0V255M128 0V255M191 0V255M0 64H255M0 128H255M0 191H255" />
          <path stroke={color} d={`M${Array.from(lut, (y, x) => `${x} ${255 - y}`).join('L')}`} />
        </svg>
        {points.map(([x, y], i) => <button key={i} aria-label={`Point ${i + 1}, input ${x}, output ${y}`} style={{ left: `${(x / 255) * 100}%`, top: `${(1 - y / 255) * 100}%` }} onKeyDown={(e) => key(e, i)} />)}
      </div>
    </div>
  );
}
