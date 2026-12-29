import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resolve, setPart } from '../model/edit';
import { DEFAULTS, MIXER, PARTS, RANGES, same, type Grade, type PartKey, type ScalarKey, type Settings } from '../model/settings';
import { Chips } from './controls/Chips';
import { Curve } from './controls/Curve';
import { Dial } from './controls/Dial';
import { Histogram } from './controls/Histogram';
import { plain, Slider, stops } from './controls/Slider';
import { Wheel } from './controls/Wheel';
import { usePhone } from './hooks';
import { Icon } from './icons';
import { auto, change, commit, getState, setValue, useStore } from './store';

interface Item { key: ScalarKey; label: string; short?: string; /** Shown only while this other setting is in use. */ when?: ScalarKey }
const item = (key: ScalarKey, label: string, extra: Partial<Item> = {}): Item => ({ key, label, ...extra });
const GROUPS: { name: string; items?: Item[]; part?: PartKey }[] = [
  { name: 'Light', items: [item('exposure', 'Exposure'), item('brightness', 'Brightness'), item('contrast', 'Contrast'), item('highlights', 'Highlights'), item('shadows', 'Shadows'), item('whites', 'Whites'), item('blacks', 'Blacks')] },
  { name: 'Curve', part: 'curves' },
  { name: 'Color', items: [item('temp', 'Warmth'), item('tint', 'Tint'), item('vibrance', 'Vibrance'), item('saturation', 'Saturation')] },
  { name: 'Mixer', part: 'hue' },
  { name: 'Grading', part: 'grade' },
  { name: 'Effects', items: [item('texture', 'Texture'), item('clarity', 'Clarity'), item('dehaze', 'Dehaze'), item('fade', 'Fade'), item('grain', 'Grain'), item('grainSize', 'Grain size', { when: 'grain' }), item('grainRough', 'Roughness', { when: 'grain' }), item('vignette', 'Vignette'), item('vignetteMid', 'Midpoint', { when: 'vignette' }), item('vignetteFeather', 'Feather', { when: 'vignette' })] },
  { name: 'Detail', items: [item('sharpen', 'Sharpen'), item('sharpenRadius', 'Radius', { when: 'sharpen' }), item('denoise', 'Noise reduction', { short: 'Noise' }), item('colorDenoise', 'Color noise')] },
];
const COLORS = ['#e5484d', '#f0883e', '#e8c93a', '#4cb35a', '#3fb8b8', '#4a7be8', '#8d5ce0', '#d553b0'];
const TRACKS: Partial<Record<ScalarKey, string>> = { temp: 'linear-gradient(90deg,#3f7fe0,#8a8a8e,#e5a93a)', tint: 'linear-gradient(90deg,#4aa84f,#8a8a8e,#c653b5)' };
const format = (k: ScalarKey) => (k === 'exposure' ? stops : k === 'sharpenRadius' ? (v: number) => v.toFixed(1) : plain);

const useSettings = () => { const edit = useStore((s) => s.edit); return resolve(edit); };
const putPart = <K extends PartKey>(key: K, v: Settings[K]) => change(setPart(getState().edit, key, v));
const visible = (items: Item[], s: Settings) => items.filter((i) => !i.when || s[i.when] !== 0);
const used = (g: (typeof GROUPS)[number], s: Settings) => g.items ? g.items.some((i) => s[i.key] !== DEFAULTS[i.key]) || (g.name === 'Color' && s.mono > 0)
  : g.name === 'Mixer' ? (['hue', 'sat', 'lum', 'gray'] as const).some((k) => s[k].some(Boolean)) : g.name === 'Curve' ? !same(s.curves, DEFAULTS.curves) || !same(s.parametric, DEFAULTS.parametric) : !same(s[PARTS.find((p) => p === g.part)!], DEFAULTS[g.part!]);
const toggleMono = (s: Settings) => { setValue('mono', s.mono >= 0.5 ? 0 : 1); commit(); };

const Scalar = ({ item: i, s }: { item: Item; s: Settings }) => {
  const [min, max, step, rest] = RANGES[i.key];
  return <Slider label={i.label} value={s[i.key]} min={min} max={max} step={step} rest={rest} track={TRACKS[i.key]} format={format(i.key)} onChange={(v) => setValue(i.key, v)} onCommit={commit} />;
};

function Mixer({ s }: { s: Settings }) {
  const [at, setAt] = useState(5), mono = s.mono >= 0.5, name = MIXER[at], list = (key: 'hue' | 'sat' | 'lum' | 'gray') => (v: number) => putPart(key, s[key].map((x, i) => (i === at ? v : x)));
  const c = COLORS[at], before = COLORS[(at + 7) % 8], after = COLORS[(at + 1) % 8];
  const row = (key: 'hue' | 'sat' | 'lum' | 'gray', label: string, track: string) => <Slider key={key} label={label} value={Math.round(s[key][at])} min={-100} max={100} track={`linear-gradient(90deg,${track})`} onChange={list(key)} onCommit={commit} />;
  return (
    <div>
      <div className="swatches" role="group" aria-label="Color">
        {MIXER.map((n, i) => <button key={n} aria-label={n} aria-pressed={i === at} style={{ color: COLORS[i] }} onClick={() => setAt(i)} />)}
      </div>
      {mono ? row('gray', `Brightness of ${name.toLowerCase()}`, '#1a1a1a,#8a8a8e,#fff') : [row('hue', 'Hue', `${before},${c},${after}`), row('sat', 'Saturation', `#6b6b6f,${c}`), row('lum', 'Luminance', `#1a1a1a,${c},#fff`)]}
    </div>
  );
}

function Grading({ s }: { s: Settings }) {
  const [more, setMore] = useState(false), g = s.grade, put = (patch: Partial<Grade>) => putPart('grade', { ...g, ...patch });
  const WHEELS = [['shadow', 'Shadows'], ['mid', 'Midtones'], ['high', 'Highlights']] as const;
  return (
    <div className="grading">
      <div className="wheels">
        {WHEELS.map(([k, label]) => <Wheel key={k} label={label} value={g[k]} onChange={(w) => put({ [k]: w })} onCommit={commit} />)}
        {more && <Wheel label="Whole photo" value={g.global} onChange={(w) => put({ global: w })} onCommit={commit} />}
      </div>
      {more && [...WHEELS, ['global', 'Whole photo'] as const].map(([k, label]) => <Slider key={k} label={`${label} brightness`} value={Math.round(g[k].l)} min={-100} max={100} onChange={(l) => put({ [k]: { ...g[k], l } })} onCommit={commit} />)}
      {more && <Slider label="Blending" value={Math.round(g.blend)} min={0} max={100} rest={50} onChange={(blend) => put({ blend })} onCommit={commit} />}
      {more && <Slider label="Balance" value={Math.round(g.balance)} min={-100} max={100} onChange={(balance) => put({ balance })} onCommit={commit} />}
      <button className="pill more" onClick={() => setMore(!more)}>{more ? 'Less' : 'More'}</button>
    </div>
  );
}
const Part = ({ name, s }: { name: string; s: Settings }) => name === 'Curve' ? <Curve value={s.curves} onChange={(c) => putPart('curves', c)} onCommit={commit} /> : name === 'Mixer' ? <Mixer s={s} /> : <Grading s={s} />;

const open = new Set(['Light', 'Color']);
function Desktop() {
  const s = useSettings();
  return (
    <div className="panel adjust-panel">
      <div className="auto"><Histogram /><button className="pill" onClick={auto}>Auto</button></div>
      {GROUPS.map((g) => <Section key={g.name} group={g} s={s} />)}
    </div>
  );
}
function Section({ group: g, s }: { group: (typeof GROUPS)[number]; s: Settings }) {
  const [shown, setShown] = useState(open.has(g.name));
  return (
    <details open={shown} onToggle={(e) => { const on = e.currentTarget.open; setShown(on); open[on ? 'add' : 'delete'](g.name); }}>
      <summary>{g.name}<i className={used(g, s) ? 'on' : ''} /><Icon name="next" /></summary>
      {shown && <div>
        {g.items ? visible(g.items, s).map((i) => <Scalar key={i.key} item={i} s={s} />) : <Part name={g.name} s={s} />}
        {g.name === 'Color' && <button className="pill wide" aria-pressed={s.mono >= 0.5} onClick={() => toggleMono(s)}>Black &amp; white</button>}
      </div>}
    </details>
  );
}

function Ring({ text, amount = 0, label, on, onClick }: { text: string; amount?: number; label: string; on?: boolean; onClick: () => void }) {
  const deg = Math.abs(amount) * 360;
  return <button aria-pressed={on} aria-label={`${label}, ${text}`} onClick={onClick}><b style={{ '--deg': `${deg}deg`, '--from': `${amount < 0 ? -deg : 0}deg` } as CSSProperties}>{text}</b>{label}</button>;
}
function Phone() {
  const s = useSettings(), [name, setName] = useState('Light'), [picked, setPicked] = useState<ScalarKey>('exposure'), rings = useRef<HTMLDivElement>(null);
  const g = GROUPS.find((x) => x.name === name)!, items = g.items ? visible(g.items, s) : [], current = items.find((i) => i.key === picked) ?? items[0];
  useEffect(() => { rings.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [current?.key]);
  const short = (k: ScalarKey) => (k === 'exposure' ? stops(s[k]).replace(/^\+/, '').replace(/0$/, '') || '0' : format(k)(s[k]));
  return (
    <div className="panel adjust-panel">
      {current ? <>
        <div className="rings" ref={rings}>
          {name === 'Light' && <Ring text="A" label="Auto" onClick={auto} />}
          {name === 'Color' && <Ring text="B&W" label="Mono" on={s.mono >= 0.5} amount={s.mono} onClick={() => toggleMono(s)} />}
          {items.map((i) => { const [min, max, , rest] = RANGES[i.key], v = s[i.key]; return <Ring key={i.key} text={short(i.key)} label={i.short ?? i.label} on={i.key === current.key} amount={(v - rest) / (v < rest ? rest - min : max - rest)} onClick={() => setPicked(i.key)} />; })}
        </div>
        {(() => { const [min, max, step, rest] = RANGES[current.key]; return <Dial key={current.key} label={current.label} value={s[current.key]} min={min} max={max} step={step} rest={rest} format={format(current.key)} onChange={(v) => setValue(current.key, v)} onCommit={commit} />; })()}
      </> : <div className="part"><Part name={name} s={s} /></div>}
      <Chips label="Adjustments" items={GROUPS.map((x) => ({ key: x.name, name: x.name }))} value={name} onPick={setName} />
    </div>
  );
}
export const AdjustPanel = () => (usePhone() ? <Phone /> : <Desktop />);
