import { useEffect, useRef, useState } from 'react';
import { cropSize, oriented } from '../engine/geometry';
import { clamp } from '../model/settings';
import { CropFrame } from './CropFrame';
import { canvas, getEngine, getState, set, shownSettings, subscribe, useStore } from './store';

const MAX_ZOOM = 8;
interface Box { x: number; y: number; w: number; h: number }

export function Stage() {
  const stage = useRef<HTMLDivElement>(null), holder = useRef<HTMLDivElement>(null), view = useRef({ zoom: 1, x: 0, y: 0 });
  const [crop, setCrop] = useState<Box | null>(null), [zoomed, setZoomed] = useState(1);
  const cropping = useStore((s) => s.tab === 'crop'), photo = useStore((s) => s.photo), comparing = useStore((s) => s.comparing);
  const redraw = useRef(() => {});

  useEffect(() => {
    const el = stage.current!, slot = holder.current!; slot.append(canvas); let frame = 0, drawn: unknown[] = [];
    const fit = (): Box | null => {
      const e = getEngine(), s = getState(); if (!e?.w || !s.photo) return null;
      const inCrop = s.tab === 'crop', pad = inCrop ? 28 : 0, W = el.clientWidth - pad * 2, H = el.clientHeight - pad * 2; if (W < 1 || H < 1) return null;
      const [pw, ph] = inCrop ? oriented(s.edit.geo, e.w, e.h) : cropSize(s.edit.geo, e.w, e.h), k = Math.min(W / pw, H / ph);
      return { w: pw * k, h: ph * k, x: pad + (W - pw * k) / 2, y: pad + (H - ph * k) / 2 };
    };
    const draw = () => {
      frame = 0; const e = getEngine(), s = getState(), f = fit(); if (!e || !f) return;
      const v = view.current, dpr = Math.min(devicePixelRatio || 1, 2.5), inCrop = s.tab === 'crop', SW = el.clientWidth, SH = el.clientHeight;
      if (inCrop) v.zoom = 1;
      if (v.zoom === 1) v.x = v.y = 0;
      const w = f.w * v.zoom, h = f.h * v.zoom, roomX = Math.max(0, (w - SW) / 2), roomY = Math.max(0, (h - SH) / 2);
      v.x = clamp(v.x, -roomX, roomX); v.y = clamp(v.y, -roomY, roomY);
      const left = f.x + f.w / 2 - w / 2 + v.x, top = f.y + f.h / 2 - h / 2 + v.y;
      const x0 = Math.max(0, left), y0 = Math.max(0, top), x1 = Math.min(SW, left + w), y1 = Math.min(SH, top + h);
      Object.assign(slot.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
      e.draw(shownSettings(s), s.edit.geo, Math.max(1, Math.round((x1 - x0) * dpr)), Math.max(1, Math.round((y1 - y0) * dpr)), {
        whole: inCrop, tile: { x: (x0 - left) / w, y: (y0 - top) / h, w: (x1 - x0) / w, h: (y1 - y0) / h }, size: [w * dpr, h * dpr],
      });
      slot.dataset.ready = 'true';
      setZoomed(Math.round(v.zoom * 100) / 100);
      setCrop((c) => { const n = inCrop ? { x: left, y: top, w, h } : null; return c && n && c.x === n.x && c.y === n.y && c.w === n.w && c.h === n.h ? c : n; });
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    redraw.current = ask;
    const off = subscribe(() => { const s = getState(), now = [s.photo, s.edit, s.preview, s.comparing, s.tab]; if (now.some((n, i) => n !== drawn[i])) { drawn = now; ask(); } });
    const size = new ResizeObserver(ask); size.observe(el);
    const e = getEngine(); if (e) e.onRestore = ask;
    ask();

    // hold to compare, drag to move, pinch or wheel to zoom, double tap to jump in and out
    const fingers = new Map<number, [number, number]>(); let hold: ReturnType<typeof setTimeout> | undefined, start: [number, number] = [0, 0], moved = false, tapped = 0, pinch = 0;
    const local = (x: number, y: number): [number, number] => { const r = el.getBoundingClientRect(); return [x - r.left - r.width / 2, y - r.top - r.height / 2]; };
    const zoomAt = (to: number, cx: number, cy: number) => { const v = view.current, z = clamp(to, 1, MAX_ZOOM), k = z / v.zoom; v.x = cx - (cx - v.x) * k; v.y = cy - (cy - v.y) * k; v.zoom = z < 1.02 ? 1 : z; ask(); };
    const release = () => { clearTimeout(hold); if (getState().comparing) set({ comparing: false }); };
    const isCrop = () => getState().tab === 'crop';
    const down = (ev: PointerEvent) => {
      if (ev.button || isCrop()) return;
      el.setPointerCapture(ev.pointerId); fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (fingers.size === 1) { start = [ev.clientX, ev.clientY]; moved = false; hold = setTimeout(() => set({ comparing: true }), 180); }
      else { release(); moved = true; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    };
    const move = (ev: PointerEvent) => {
      const was = fingers.get(ev.pointerId); if (!was) return;
      const now: [number, number] = [ev.clientX, ev.clientY], v = view.current; fingers.set(ev.pointerId, now);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), [cx, cy] = local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        v.x += (now[0] - was[0]) / 2; v.y += (now[1] - was[1]) / 2; if (pinch) zoomAt((v.zoom * d) / pinch, cx, cy); pinch = d; return;
      }
      if (!moved && Math.hypot(now[0] - start[0], now[1] - start[1]) > 6) { moved = true; if (!getState().comparing) clearTimeout(hold); }
      if (moved && v.zoom > 1 && !getState().comparing) { v.x += now[0] - was[0]; v.y += now[1] - was[1]; ask(); }
    };
    const up = (ev: PointerEvent) => {
      if (!fingers.delete(ev.pointerId)) return;
      const compared = getState().comparing; release(); pinch = 0;
      if (moved || compared || ev.type === 'pointercancel') return;
      const t = performance.now(); if (t - tapped < 320) { tapped = 0; const [cx, cy] = local(ev.clientX, ev.clientY); zoomAt(view.current.zoom > 1 ? 1 : 2.5, cx, cy); } else tapped = t;
    };
    const wheel = (ev: WheelEvent) => { ev.preventDefault(); if (isCrop()) return; const [cx, cy] = local(ev.clientX, ev.clientY); zoomAt(view.current.zoom * Math.exp(-ev.deltaY / (ev.ctrlKey ? 120 : 400)), cx, cy); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false });
    return () => { off(); size.disconnect(); cancelAnimationFrame(frame); clearTimeout(hold); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
  }, []);
  useEffect(() => { view.current = { zoom: 1, x: 0, y: 0 }; redraw.current(); }, [photo]);

  return (
    <section className={`stage${cropping ? ' cropping' : ''}`} ref={stage} data-zoom={zoomed} aria-label={photo ? `${photo.name}. Press and hold to see the original.` : 'Photo'}>
      <div className="photo" ref={holder} />
      {crop && <CropFrame box={crop} />}
      {comparing && <p className="badge">Original</p>}
    </section>
  );
}
