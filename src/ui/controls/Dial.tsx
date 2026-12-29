import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp } from '../../model/settings';
import { plain, type ValueProps } from './Slider';

/** A ruler that slides under a fixed needle, so a thumb never covers the number. */
export function Dial({ label, value, min, max, step = 1, rest = 0, format = plain, pixels = 4, onChange, onCommit }: ValueProps & { pixels?: number }) {
  const drag = useRef<{ x: number; from: number } | null>(null), units = (v: number) => (v / step) * pixels;
  const go = (v: number) => { const n = clamp(Number((Math.round(v / step) * step).toFixed(4)), min, max); if (n !== value) { if (n === rest) navigator.vibrate?.(8); onChange(n); } };
  const move = (e: PointerEvent) => { if (!drag.current) return; const v = drag.current.from - ((e.clientX - drag.current.x) / pixels) * step; go(Math.abs(v - rest) < step * 1.5 && Math.abs(drag.current.from - rest) > step * 2 ? rest : v); };
  const end = () => { if (drag.current) { drag.current = null; onCommit(); } };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!d) return;
    e.preventDefault(); go(value + d * step * (e.shiftKey ? 10 : 1)); requestAnimationFrame(onCommit);
  };
  return (
    <div className="dial" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={format(value)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, from: value }; }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onDoubleClick={() => { onChange(rest); onCommit(); }} onKeyDown={key}>
      <output>{format(value)}</output>
      <i style={{ '--len': `${units(max - min) + 1}px`, '--start': `${units(min)}px`, '--zero': `${units(rest - min)}px`, '--x': `${-units(value)}px`, '--tick': `${pixels * 2.5}px` } as CSSProperties} />
    </div>
  );
}
