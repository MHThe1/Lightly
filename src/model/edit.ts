import { fadeCurve } from './curve';
import { clamp, DEFAULTS, PARTS, RANGES, same, SCALARS, type Curves, type Grade, type Parametric, type PartKey, type ScalarKey, type Settings, type Wheel } from './settings';

/** The crop, as fractions of the photo after turning and straightening. */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Geometry { rot: 0 | 1 | 2 | 3; flip: boolean; angle: number; rect: Rect; ratio: number | null }

/** An edit is a preset at some strength, plus your own changes on top. It never touches the photo. */
export interface Edit {
  presetId: string | null;
  base: Partial<Settings>;
  strength: number;
  /** Sliders are stored as distance from the preset; curves, wheels and mixer replace the preset's. */
  own: Partial<Settings>;
  geo: Geometry;
}

export const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };
export const freshGeometry = (): Geometry => ({ rot: 0, flip: false, angle: 0, rect: { ...FULL }, ratio: null });
export const fresh = (): Edit => ({ presetId: null, base: {}, strength: 100, own: {}, geo: freshGeometry() });

const fadeWheel = (w: Wheel, k: number): Wheel => ({ h: w.h, s: w.s * k, l: w.l * k });
const fadeList = (v: number[], k: number) => v.map((x) => x * k);
const toward = (from: number, to: number, k: number) => from + (to - from) * k;

const fadePart: { [K in PartKey]: (v: Settings[K], k: number) => Settings[K] } = {
  hue: fadeList, sat: fadeList, lum: fadeList, gray: fadeList,
  grade: (g: Grade, k) => ({
    shadow: fadeWheel(g.shadow, k), mid: fadeWheel(g.mid, k), high: fadeWheel(g.high, k), global: fadeWheel(g.global, k),
    blend: g.blend, balance: g.balance,
  }),
  parametric: (p: Parametric, k) => ({ ...p, shadows: p.shadows * k, darks: p.darks * k, lights: p.lights * k, highlights: p.highlights * k }),
  curves: (c: Curves, k) => ({ all: fadeCurve(c.all, k), r: fadeCurve(c.r, k), g: fadeCurve(c.g, k), b: fadeCurve(c.b, k) }),
};

const presetScalar = (e: Edit, key: ScalarKey) => toward(DEFAULTS[key], e.base[key] ?? DEFAULTS[key], e.strength / 100);

function resolvePart<K extends PartKey>(e: Edit, key: K): Settings[K] {
  const own = e.own[key], base = e.base[key];
  if (own) return own as Settings[K];
  if (!base) return DEFAULTS[key];
  return e.strength === 100 ? (base as Settings[K]) : fadePart[key](base as Settings[K], e.strength / 100);
}

export function resolve(e: Edit): Settings {
  const out = { ...DEFAULTS };
  for (const key of SCALARS) out[key] = clamp(presetScalar(e, key) + (e.own[key] ?? 0), RANGES[key][0], RANGES[key][1]);
  for (const key of PARTS) Object.assign(out, { [key]: resolvePart(e, key) });
  return out;
}

export function setScalar(e: Edit, key: ScalarKey, value: number): Edit {
  const offset = Number((value - presetScalar(e, key)).toFixed(4));
  const { [key]: _, ...own } = e.own;
  return { ...e, own: (offset ? { ...own, [key]: offset } : own) as Partial<Settings> };
}

export const setPart = <K extends PartKey>(e: Edit, key: K, value: Settings[K]): Edit => ({ ...e, own: { ...e.own, [key]: value } });

export const applyPreset = (e: Edit, p: { id: string; settings: Partial<Settings> } | null): Edit =>
  ({ ...e, presetId: p?.id ?? null, base: p?.settings ?? {}, strength: 100, own: {} });

export const isUntouched = (e: Edit) => same(resolve(e), DEFAULTS);

export class History {
  private past: Edit[] = [];
  private future: Edit[] = [];
  constructor(private now: Edit) {}
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  push(e: Edit) {
    if (same(e, this.now)) return;
    this.past.push(this.now); this.future = []; this.now = e;
  }
  undo(): Edit | null {
    const e = this.past.pop(); if (!e) return null;
    this.future.push(this.now); return (this.now = e);
  }
  redo(): Edit | null {
    const e = this.future.pop(); if (!e) return null;
    this.past.push(this.now); return (this.now = e);
  }
}
