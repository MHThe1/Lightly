import { useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react';

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => { const m = matchMedia(query), fn = () => setOn(m.matches); fn(); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn); }, [query]);
  return on;
}
export const usePhone = () => useMedia('(max-width: 820px)');

/** Right-click, the menu key, or a long press, which iPhones don't report on their own. */
export function useContextMenu(open: (x: number, y: number) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), opened = useRef(false), from = useRef([0, 0]);
  const stop = () => clearTimeout(timer.current);
  return {
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault(); stop(); if (opened.current) return;
      const r = e.currentTarget.getBoundingClientRect(); open(e.clientX || r.left + 20, e.clientY || r.top + 20);
    },
    onPointerDown: (e: PointerEvent) => {
      opened.current = false; from.current = [e.clientX, e.clientY]; if (e.pointerType !== 'touch') return;
      timer.current = setTimeout(() => { opened.current = true; open(from.current[0], from.current[1]); }, 480);
    },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - from.current[0], e.clientY - from.current[1]) > 8) stop(); },
    onPointerUp: stop, onPointerCancel: stop,
    onClickCapture: (e: MouseEvent) => { if (opened.current) { e.stopPropagation(); e.preventDefault(); opened.current = false; } },
  };
}
