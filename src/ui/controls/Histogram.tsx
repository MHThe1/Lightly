import { useEffect, useRef } from 'react';
import { getEngine, getState, shownSettings, subscribe } from '../store';

export function Histogram() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined, shown: unknown;
    const draw = () => {
      timer = undefined; const c = ref.current, e = getEngine(), s = getState(); if (!c || !e?.w || !c.clientWidth) return;
      const W = (c.width = c.clientWidth * 2), H = (c.height = c.clientHeight * 2), x = c.getContext('2d')!, d = e.picture(shownSettings(), s.edit.geo, 120).data;
      const bins = [0, 1, 2].map(() => new Float32Array(64));
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) bins[k][d[i + k] >> 2]++;
      const top = bins.flatMap((b) => [...b]).sort((a, b) => b - a)[6] || 1;
      x.globalCompositeOperation = 'lighter';
      bins.forEach((b, k) => { x.fillStyle = ['#7a3030', '#2f6e3a', '#2f4d8a'][k]; x.beginPath(); x.moveTo(0, H); b.forEach((v, i) => x.lineTo((i / 63) * W, H - Math.min(1, v / top) * (H - 2))); x.lineTo(W, H); x.fill(); });
    };
    const ask = () => { const s = getState(), now = [s.edit, s.preview, s.comparing, s.photo]; if (Array.isArray(shown) && now.every((v, i) => v === (shown as unknown[])[i])) return; shown = now; timer ??= setTimeout(draw, 60); };
    ask(); const off = subscribe(ask); return () => { off(); clearTimeout(timer); };
  }, []);
  return <canvas className="histogram" ref={ref} role="img" aria-label="Histogram" />;
}
