import type { Preset } from '../lightroom/convert';
import { DEFAULTS, MIXER, type Curves, type Settings, type Wheel } from '../model/settings';

type Color = (typeof MIXER)[number];
type Tone = [hue: number, amount: number, brightness?: number];
interface Extra {
  /** Color grading for shadows, midtones and highlights. */
  g?: [shadows: Tone | 0, midtones: Tone | 0, highlights: Tone | 0];
  /** Mixer: hue, saturation, luminance. */
  m?: Partial<Record<Color, [number, number, number]>>;
  /** How bright each color turns in black and white. */
  bw?: Partial<Record<Color, number>>;
  c?: Partial<Curves>;
}
type Scalars = Partial<Omit<Settings, 'hue' | 'sat' | 'lum' | 'gray' | 'grade' | 'parametric' | 'curves' | 'brightness' | 'fade'>>;

const wheel = (t: Tone | 0): Wheel => (t ? { h: t[0], s: t[1], l: t[2] ?? 0 } : { h: 0, s: 0, l: 0 });

/** One preset, written as short as possible. */
export const look = (name: string, scalars: Scalars, { g, m, bw, c }: Extra = {}): Omit<Preset, 'id' | 'group'> => {
  const settings: Partial<Settings> = { ...scalars };
  if (bw) { settings.mono = 1; settings.gray = MIXER.map((k) => bw[k] ?? 0); }
  if (m) (['hue', 'sat', 'lum'] as const).forEach((part, i) => { settings[part] = MIXER.map((k) => m[k]?.[i] ?? 0); });
  if (g) settings.grade = { ...DEFAULTS.grade, shadow: wheel(g[0]), mid: wheel(g[1]), high: wheel(g[2]) };
  if (c) settings.curves = { ...structuredClone(DEFAULTS.curves), ...c };
  return { name, settings };
};
