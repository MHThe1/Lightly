// Every adjustment, in Lightroom's names, units and ranges, so presets carry over unchanged.
export type Point = [x: number, y: number];
export interface Wheel { h: number; s: number; l: number }

export interface Grade { shadow: Wheel; mid: Wheel; high: Wheel; global: Wheel; blend: number; balance: number }
export interface Parametric { shadows: number; darks: number; lights: number; highlights: number; split1: number; split2: number; split3: number }
export interface Curves { all: Point[]; r: Point[]; g: Point[]; b: Point[] }

// key: [min, max, step, default]
const SCALAR_SPEC = {
  exposure: [-5, 5, 0.05, 0],
  brightness: [-100, 100, 1, 0],
  contrast: [-100, 100, 1, 0],
  highlights: [-100, 100, 1, 0],
  shadows: [-100, 100, 1, 0],
  whites: [-100, 100, 1, 0],
  blacks: [-100, 100, 1, 0],
  temp: [-100, 100, 1, 0],
  tint: [-100, 100, 1, 0],
  vibrance: [-100, 100, 1, 0],
  saturation: [-100, 100, 1, 0],
  texture: [-100, 100, 1, 0],
  clarity: [-100, 100, 1, 0],
  dehaze: [-100, 100, 1, 0],
  fade: [0, 100, 1, 0],
  grain: [0, 100, 1, 0],
  grainSize: [0, 100, 1, 25],
  grainRough: [0, 100, 1, 50],
  vignette: [-100, 100, 1, 0],
  vignetteMid: [0, 100, 1, 50],
  vignetteFeather: [0, 100, 1, 50],
  sharpen: [0, 150, 1, 0],
  sharpenRadius: [0.5, 3, 0.1, 1],
  denoise: [0, 100, 1, 0],
  colorDenoise: [0, 100, 1, 0],
  mono: [0, 1, 1, 0],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type ScalarKey = keyof typeof SCALAR_SPEC;
export type Settings = Record<ScalarKey, number> & {
  hue: number[]; sat: number[]; lum: number[]; gray: number[];
  grade: Grade; parametric: Parametric; curves: Curves;
};
export type PartKey = Exclude<keyof Settings, ScalarKey>;

export const SCALARS = Object.keys(SCALAR_SPEC) as ScalarKey[];
export const RANGES: Record<ScalarKey, readonly [min: number, max: number, step: number, initial: number]> = SCALAR_SPEC;
export const PARTS: PartKey[] = ['hue', 'sat', 'lum', 'gray', 'grade', 'parametric', 'curves'];
export const MIXER = ['Red', 'Orange', 'Yellow', 'Green', 'Aqua', 'Blue', 'Purple', 'Magenta'] as const;

const wheel = (): Wheel => ({ h: 0, s: 0, l: 0 });
const straight = (): Point[] => [[0, 0], [255, 255]];
const eight = () => [0, 0, 0, 0, 0, 0, 0, 0];

export const DEFAULTS: Settings = {
  ...(Object.fromEntries(SCALARS.map((k) => [k, RANGES[k][3]])) as Record<ScalarKey, number>),
  hue: eight(), sat: eight(), lum: eight(), gray: eight(),
  grade: { shadow: wheel(), mid: wheel(), high: wheel(), global: wheel(), blend: 50, balance: 0 },
  parametric: { shadows: 0, darks: 0, lights: 0, highlights: 0, split1: 25, split2: 50, split3: 75 },
  curves: { all: straight(), r: straight(), g: straight(), b: straight() },
};

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
