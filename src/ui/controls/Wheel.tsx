import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Wheel as Tone } from '../../model/settings';

export function Wheel({ label, value, onChange, onCommit }: { label: string; value: Tone; onChange: (w: Tone) => void; onCommit: () => void }) {
  const held = useRef(false), rad = (value.h * Math.PI) / 180, x = Math.cos(rad) * value.s, y = Math.sin(rad) * value.s;
  const put = (nx: number, ny: number) => { const s = Math.min(100, Math.round(Math.hypot(nx, ny))); onChange({ ...value, s, h: s ? Math.round((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360 : value.h }); };
  const move = (e: PointerEvent) => { if (!held.current) return; const r = e.currentTarget.getBoundingClientRect(); put(((e.clientX - r.left) / r.width - 0.5) * 200, ((e.clientY - r.top) / r.height - 0.5) * 200); };
  const end = () => { if (held.current) { held.current = false; onCommit(); } };
  const key = (e: KeyboardEvent) => { const d = { ArrowRight: [4, 0], ArrowLeft: [-4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (d) { e.preventDefault(); put(x + d[0], y + d[1]); requestAnimationFrame(onCommit); } };
  return (
    <div className="wheel-box">
      <div className="wheel" role="group" tabIndex={0} aria-label={`${label} color`} aria-description={`Hue ${value.h}, amount ${Math.round(value.s)}. Arrow keys move it.`}
        onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        onDoubleClick={() => { onChange({ h: 0, s: 0, l: value.l }); onCommit(); }} onKeyDown={key}>
        <i style={{ left: `${50 + x / 2}%`, top: `${50 + y / 2}%` }} />
      </div>
      {label}
    </div>
  );
}
