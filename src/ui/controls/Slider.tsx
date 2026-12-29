import { useEffect, useId, useRef, type CSSProperties } from 'react';

export interface ValueProps {
  label: string; value: number; min: number; max: number; step?: number;
  /** Where the fill starts and where a double click returns to. */
  rest?: number;
  track?: string; format?: (v: number) => string;
  onChange: (v: number) => void; onCommit: () => void;
}
export const plain = (v: number) => String(Math.round(v) || 0);
export const stops = (v: number) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`);

export function Slider({ label, value, min, max, step = 1, rest = 0, track, format = plain, onChange, onCommit }: ValueProps) {
  const id = useId(), at = (v: number) => ((v - min) / (max - min)) * 100, a = at(Math.min(max, Math.max(min, rest))), b = at(value);
  // screen readers and voice control move a slider without any pointer or key; the browser still sends its own change event
  const input = useRef<HTMLInputElement>(null), done = useRef(onCommit); done.current = onCommit;
  useEffect(() => { const el = input.current!, on = () => done.current(); el.addEventListener('change', on); return () => el.removeEventListener('change', on); }, []);
  const style = { '--a': `${Math.min(a, b)}%`, '--b': `${Math.max(a, b)}%`, ...(track && { '--track': track }) } as CSSProperties;
  return (
    <div className="row" onDoubleClick={() => { onChange(rest); onCommit(); }}>
      <label htmlFor={id}>{label}</label>
      <output className={value !== rest ? 'on' : ''}>{format(value)}</output>
      <input id={id} ref={input} type="range" min={min} max={max} step={step} value={value} style={style} aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
    </div>
  );
}
