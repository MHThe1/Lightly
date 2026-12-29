// The one place that knows how Lightroom's setting names relate to ours.
import { clamp, DEFAULTS, MIXER, RANGES, type Curves, type Grade, type Parametric, type PartKey, type Point, type ScalarKey, type Settings } from '../model/settings';

export interface Preset {
  id: string;
  name: string;
  group: string;
  settings: Partial<Settings>;
  /** Parts of a Lightroom preset we can't show, kept so that exporting it again loses nothing. */
  extras?: Extras;
}
export interface Extras { attrs: Record<string, string>; xml: string }
export interface ReadResult { preset: Preset; notShown: string[] }
export class NotAPreset extends Error {
  constructor(message = 'Not a Lightroom preset') { super(message); this.name = 'NotAPreset'; }
}

/** What a preset file holds, whichever format it came in. */
export interface Source {
  values: Map<string, string>;
  lists: Map<string, string[]>;
  /** Names of nested parts such as masks and profiles. */
  parts: Map<string, string>;
  xml: string;
}

export const SCALAR_NAMES: Partial<Record<ScalarKey, string>> = {
  exposure: 'Exposure2012', contrast: 'Contrast2012', highlights: 'Highlights2012', shadows: 'Shadows2012', whites: 'Whites2012', blacks: 'Blacks2012',
  temp: 'IncrementalTemperature', tint: 'IncrementalTint', vibrance: 'Vibrance', saturation: 'Saturation',
  texture: 'Texture', clarity: 'Clarity2012', dehaze: 'Dehaze',
  grain: 'GrainAmount', grainSize: 'GrainSize', grainRough: 'GrainFrequency',
  vignette: 'PostCropVignetteAmount', vignetteMid: 'PostCropVignetteMidpoint', vignetteFeather: 'PostCropVignetteFeather',
  sharpen: 'Sharpness', sharpenRadius: 'SharpenRadius', denoise: 'LuminanceSmoothing', colorDenoise: 'ColorNoiseReduction',
};
export const MIXER_NAMES = { hue: 'HueAdjustment', sat: 'SaturationAdjustment', lum: 'LuminanceAdjustment', gray: 'GrayMixer' } as const;
export const CURVE_NAMES = { all: 'ToneCurvePV2012', r: 'ToneCurvePV2012Red', g: 'ToneCurvePV2012Green', b: 'ToneCurvePV2012Blue' } as const;
export const WHEEL_NAMES = {
  shadow: { h: 'SplitToningShadowHue', s: 'SplitToningShadowSaturation', l: 'ColorGradeShadowLum' },
  mid: { h: 'ColorGradeMidtoneHue', s: 'ColorGradeMidtoneSat', l: 'ColorGradeMidtoneLum' },
  high: { h: 'SplitToningHighlightHue', s: 'SplitToningHighlightSaturation', l: 'ColorGradeHighlightLum' },
  global: { h: 'ColorGradeGlobalHue', s: 'ColorGradeGlobalSat', l: 'ColorGradeGlobalLum' },
} as const;
export const PARAMETRIC_NAMES: Record<keyof Parametric, string> = {
  shadows: 'ParametricShadows', darks: 'ParametricDarks', lights: 'ParametricLights', highlights: 'ParametricHighlights',
  split1: 'ParametricShadowSplit', split2: 'ParametricMidtoneSplit', split3: 'ParametricHighlightSplit',
};
export const HEADER: Record<string, string> = {
  PresetType: 'Normal', Cluster: '', UUID: '', SupportsAmount: 'True', SupportsColor: 'True', SupportsMonochrome: 'True',
  SupportsHighDynamicRange: 'True', SupportsNormalDynamicRange: 'True', SupportsSceneReferred: 'True', SupportsOutputReferred: 'True',
  CameraModelRestriction: '', Copyright: '', ContactInfo: '', Version: '15.0', ProcessVersion: '11.0', HasSettings: 'True',
};

const PLAIN_PROFILES = new Set(['', 'Adobe Color', 'Adobe Standard', 'Adobe Monochrome', 'Default Color', 'Embedded']);
const isTrue = (v?: string) => /^(true|1)$/i.test(v ?? '');

/** A stable 32-digit id, so a preset keeps its identity when it is exported twice. */
export function uuidOf(id: string): string {
  const bare = id.replace(/-/g, '').toUpperCase();
  if (/^[0-9A-F]{32}$/.test(bare)) return bare;
  return [0x811c9dc5, 0x1000193, 0x9e3779b9, 0x85ebca6b].map((seed) => {
    let h = seed;
    for (const c of id) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) ^ (h >>> 13);
    return (h >>> 0).toString(16).padStart(8, '0');
  }).join('').toUpperCase();
}

export function convert(src: Source, name: string, group: string): ReadResult {
  const used = new Set<string>(), settings: Partial<Settings> = {}, notShown: string[] = [];
  const num = (key: string): number | undefined => {
    const raw = src.values.get(key); if (raw === undefined) return undefined;
    used.add(key);
    const v = Number(raw.trim() || NaN); return Number.isFinite(v) ? v : undefined;
  };
  const scalar = (key: ScalarKey, v: number | undefined) => { if (v !== undefined) settings[key] = clamp(v, RANGES[key][0], RANGES[key][1]); };
  const part = <K extends PartKey>(key: K, v: Settings[K]) => { Object.assign(settings, { [key]: v }); };

  for (const [key, lr] of Object.entries(SCALAR_NAMES) as [ScalarKey, string][]) scalar(key, num(lr));
  const gray = src.values.get('ConvertToGrayscale');
  if (gray !== undefined) { used.add('ConvertToGrayscale'); settings.mono = isTrue(gray) ? 1 : 0; }

  for (const [key, prefix] of Object.entries(MIXER_NAMES) as [keyof typeof MIXER_NAMES, string][]) {
    const v = MIXER.map((c) => num(prefix + c));
    if (v.some((x) => x !== undefined)) part(key, v.map((x) => clamp(x ?? 0, -100, 100)));
  }

  const grade: Grade = structuredClone(DEFAULTS.grade); let graded = false;
  for (const w of ['shadow', 'mid', 'high', 'global'] as const) for (const k of ['h', 's', 'l'] as const) {
    const v = num(WHEEL_NAMES[w][k]);
    if (v !== undefined) { graded = true; grade[w][k] = k === 'h' ? ((v % 360) + 360) % 360 : clamp(v, k === 's' ? 0 : -100, 100); }
  }
  const blend = num('ColorGradeBlending'), balance = num('SplitToningBalance');
  if (graded || blend !== undefined || balance !== undefined) part('grade', { ...grade, blend: clamp(blend ?? 100, 0, 100), balance: clamp(balance ?? 0, -100, 100) });

  const parametric = { ...DEFAULTS.parametric }; let shaped = false;
  for (const [k, lr] of Object.entries(PARAMETRIC_NAMES) as [keyof Parametric, string][]) {
    const v = num(lr); if (v !== undefined) { shaped = true; parametric[k] = clamp(v, -100, 100); }
  }
  if (shaped) part('parametric', parametric);

  const curve = (lr: string): Point[] | undefined => {
    const list = src.lists.get(lr); if (!list) return undefined;
    used.add(lr);
    const pts = list.map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)) as Point[];
    return pts.length >= 2 ? pts.map(([x, y]) => [clamp(x, 0, 255), clamp(y, 0, 255)]) : undefined;
  };
  const curves: Partial<Curves> = {};
  for (const [k, lr] of Object.entries(CURVE_NAMES) as [keyof Curves, string][]) { const c = curve(lr); if (c) curves[k] = c; }

  // Lightroom 3 and earlier used other sliders. The closest equivalents:
  const modern = [...src.values.keys(), ...src.lists.keys()].some((k) => k.includes('2012'));
  if (!modern && ['Exposure', 'FillLight', 'HighlightRecovery', 'Contrast', 'Clarity', 'Brightness'].some((k) => src.values.has(k))) {
    scalar('exposure', num('Exposure')); scalar('contrast', num('Contrast')); scalar('clarity', num('Clarity')); scalar('shadows', num('FillLight'));
    const recovery = num('HighlightRecovery'), brightness = num('Brightness'), blacks = num('Shadows');
    scalar('highlights', recovery === undefined ? undefined : -recovery || 0);
    scalar('brightness', brightness === undefined ? undefined : Math.round((brightness - 50) / 1.5));
    scalar('blacks', blacks === undefined ? undefined : Math.round((5 - blacks) * 2));
    const c = curve('ToneCurve'); if (c) curves.all = c;
    notShown.push('Made for an old Lightroom version'); used.add('ProcessVersion'); // the converted sliders need the current one
  }
  if (Object.keys(curves).length) part('curves', { ...structuredClone(DEFAULTS.curves), ...curves });

  // what we can't show
  const temperature = src.values.get('Temperature') ?? src.values.get('ColorTemperature');
  if (temperature !== undefined) notShown.push('Fixed white balance');
  const profile = src.parts.get('Look') ?? '', camera = src.values.get('CameraProfile') ?? '';
  if (!PLAIN_PROFILES.has(profile) || !PLAIN_PROFILES.has(camera)) notShown.push('Adobe profile');
  const has = (re: RegExp) => [...src.parts.keys()].some((k) => re.test(k));
  if (has(/^(MaskGroupBased|GradientBased|PaintBased|CircularGradientBased)/)) notShown.push('Masks');
  if (has(/^(Retouch|RedEye)/)) notShown.push('Healing');
  if (isTrue(src.values.get('LensProfileEnable'))) notShown.push('Lens corrections');
  if (src.lists.get('PointColors')?.some((v) => !/^\s*-1(\.0+)?(\s*,|\s*$)/.test(v))) notShown.push('Point color');

  const attrs: Record<string, string> = {};
  for (const [k, v] of src.values) if (!used.has(k) && v !== '' && !(k in HEADER && (k !== 'ProcessVersion' || v === HEADER.ProcessVersion))) attrs[k] = v;
  for (const k of ['Copyright', 'ContactInfo', 'Cluster', 'CameraModelRestriction']) if (src.values.get(k)) attrs[k] = src.values.get(k)!;

  const extras = Object.keys(attrs).length || src.xml ? { attrs, xml: src.xml } : undefined;
  if (!Object.keys(settings).length && !extras) throw new NotAPreset();
  const id = uuidOf(src.values.get('UUID') || JSON.stringify([group, name, settings]));
  return { preset: { id, name, group, settings, ...(extras && { extras }) }, notShown };
}
