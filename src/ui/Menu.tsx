import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { clamp } from '../model/settings';
import { set, useStore } from './store';

export function Menu() {
  const menu = useStore((s) => s.menu), ref = useRef<HTMLDivElement>(null), before = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!menu || !el) return;
    before.current = document.activeElement;
    el.style.left = `${clamp(menu.x, 12, innerWidth - el.offsetWidth - 12)}px`; el.style.top = `${clamp(menu.y, 12, innerHeight - el.offsetHeight - 12)}px`;
    el.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [menu]);
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) set({ menu: null }); };
    addEventListener('pointerdown', away, true); return () => removeEventListener('pointerdown', away, true);
  }, [menu]);
  if (!menu) return null;
  const close = () => { set({ menu: null }); (before.current as HTMLElement | null)?.focus?.({ preventScroll: true }); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); return; }
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')]; all[(all.indexOf(document.activeElement as HTMLElement) + d + all.length) % all.length]?.focus();
  };
  return (
    <div className="menu" role="menu" ref={ref} onKeyDown={key}>
      {menu.items.map((i) => <button key={i.label} role="menuitem" disabled={i.disabled} onClick={() => { close(); i.run(); }}>{i.label}</button>)}
    </div>
  );
}
