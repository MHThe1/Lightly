import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { deliver } from '../engine/save';
import { Chips } from '../ui/controls/Chips';
import { Slider } from '../ui/controls/Slider';
import { Icon } from '../ui/icons';
import { Dialog } from '../ui/Sheets';
import { openMenu, set as setApp, takers, toast } from '../ui/store';
import { drawFrame, HEIGHT, WIDTH } from './draw';
import { WORD_FONT } from './effects';
import { CannotMake, makeVideo } from './make';
import { SAMPLES } from './songs';
import { layers } from './subject';
import { addPhotos, chooseFile, chooseLook, chooseOwn, chooseSample, chooseTemplate, cutOut, get, keepWhole, movePhoto, moveStart, plateOf, plates, player, playVideo, PRESETS, removePhoto, replay, set, setNudge, setWords, soundOf, sources, stopVideo, takeVideoFiles, templateOf, timeline, useVideo, type VideoTab } from './state';
import { cutsOut, shoppingList, slots, TEMPLATES } from './templates';
import { beatsNeeded, fit, makeTimeline, ranked } from './timeline';

const TABS: [VideoTab, string][] = [['music', 'Music'], ['template', 'Template'], ['photos', 'Photos']];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Screen() {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), playing = useVideo((s) => s.playing), track = useVideo((s) => s.track), loading = useVideo((s) => s.loading), items = useVideo((s) => s.items), template = useVideo((s) => s.template), start = useVideo((s) => s.start), nudge = useVideo((s) => s.nudge), words = useVideo((s) => s.words), cutting = useVideo((s) => s.cutting);
  useEffect(() => {
    const c = ref.current!, b = box.current!, x = c.getContext('2d', { alpha: false })!; let frame = 0;
    const draw = () => {
      const h = Math.min(b.clientHeight, (b.clientWidth * HEIGHT) / WIDTH), w = Math.min(WIDTH, Math.round(((h * WIDTH) / HEIGHT) * Math.min(2, devicePixelRatio || 1))); if (w < 2) return;
      const tall = Math.round((w * HEIGHT) / WIDTH); if (c.width !== w || c.height !== tall) { c.width = w; c.height = tall; c.style.width = `${(h * WIDTH) / HEIGHT}px`; c.style.height = `${h}px`; }
      const line = timeline(); x.setTransform(w / WIDTH, 0, 0, w / WIDTH, 0, 0); if (line) drawFrame(x, line, plates(), playing ? Math.min(line.length - 0.001, player.now()) : 0.3); else { x.fillStyle = '#1c1c1e'; x.fillRect(0, 0, WIDTH, HEIGHT); }
    };
    const loop = () => { draw(); frame = requestAnimationFrame(loop); }, size = new ResizeObserver(draw); size.observe(b);
    if (playing) loop(); else { draw(); void document.fonts.load(WORD_FONT, words).then(() => document.fonts.ready).then(draw); }
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [playing, track, items, template, start, nudge, words]);
  return (
    <div className="stage video-stage" ref={box}>
      <button className="screen" aria-label={playing ? 'Pause' : 'Play'} disabled={!track} onClick={() => (playing ? stopVideo() : void playVideo())}>
        <canvas ref={ref} aria-hidden="true" />{!playing && track && !loading && <span className="play"><Icon name="play" /></span>}
      </button>
      {loading && <div className="badge" role="status">Finding the beat…</div>}
      {!loading && cutting > 0 && <div className="badge" role="status">Cutting out… {cutting} left</div>}
    </div>
  );
}

function Wave() {
  const track = useVideo((s) => s.track)!, start = useVideo((s) => s.start), template = useVideo((s) => s.template), box = useRef<HTMLDivElement>(null), held = useRef<number | null>(null);
  const { beats } = track, t = TEMPLATES.find((x) => x.id === template)!, line = makeTimeline(t, beats, start), total = beats.duration, bar = 4;
  const near = (time: number) => { let best = 0; beats.beats.forEach((v, i) => { if (Math.abs(v - time) < Math.abs(beats.beats[best] - time)) best = i; }); return best; };
  const timeAt = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * total; };
  // dragging the window keeps hold of the spot that was grabbed; tapping elsewhere centres the window there
  const down = (e: PointerEvent) => { const at = timeAt(e); e.currentTarget.setPointerCapture(e.pointerId); held.current = at >= line.start && at <= line.start + line.length ? at - line.start : line.length / 2; move(e); };
  const move = (e: PointerEvent) => { if (held.current !== null) moveStart(near(timeAt(e) - held.current)); };
  const key = (e: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -bar, PageUp: bar }[e.key]; if (d) { e.preventDefault(); moveStart(start + d); } };
  return (
    <div className="wave-row">
      <button className="round" aria-label="One bar earlier" onClick={() => moveStart(start - bar)}><Icon name="back" /></button>
      <div className="wave" ref={box} role="slider" tabIndex={0} aria-label="Where the video starts in the song" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(line.start)} aria-valuetext={`${clock(line.start)} to ${clock(line.start + line.length)}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }} onKeyDown={key}>
        <svg viewBox="0 0 160 40" preserveAspectRatio="none" aria-hidden="true">{track.shape.map((v, i) => { const at = ((i + 0.5) / 160) * total, h = 3 + v * 35; return <rect key={i} x={i + 0.2} y={20 - h / 2} width={0.6} height={h} className={at >= line.start && at <= line.start + line.length ? 'on' : ''} />; })}</svg>
        <i style={{ left: `${(line.start / total) * 100}%`, width: `${(line.length / total) * 100}%` }} />
      </div>
      <button className="round" aria-label="One bar later" onClick={() => moveStart(start + bar)}><Icon name="next" /></button>
    </div>
  );
}

function MusicPanel({ onChoose }: { onChoose: () => void }) {
  const track = useVideo((s) => s.track), own = useVideo((s) => s.own), nudge = useVideo((s) => s.nudge), start = useVideo((s) => s.start), template = useVideo((s) => s.template);
  const line = track && makeTimeline(TEMPLATES.find((t) => t.id === template)!, track.beats, start), songs = [own ? { key: own.id, name: own.name } : { key: 'choose', name: 'Choose your own' }, ...SAMPLES.map((s) => ({ key: s.id, name: s.name }))];
  return (
    <div className="panel music-panel">
      <Chips label="Songs" value={track?.id ?? ''} items={songs} onPick={(id) => (id === 'choose' ? onChoose() : id === own?.id ? chooseOwn() : void chooseSample(id))}>{own && <button onClick={onChoose}>Choose another</button>}</Chips>
      {track && line && <>
        <Wave />
        <p className="caption-line">{track.beats.steady ? `${Math.round(track.beats.bpm)} BPM` : `About ${Math.round(track.beats.bpm)} BPM, and the tempo moves`}. Plays {clock(line.start)} to {clock(line.start + line.length)}.</p>
        <div className="strength"><Slider label="Timing" min={-150} max={150} step={5} value={nudge} format={(v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} ms`} onChange={setNudge} onCommit={replay} /></div>
      </>}
    </div>
  );
}

function TemplatePanel() {
  const track = useVideo((s) => s.track), template = useVideo((s) => s.template), words = useVideo((s) => s.words), order = track ? ranked(TEMPLATES, track.beats) : TEMPLATES, list = [...order.filter(cutsOut), ...order.filter((t) => !cutsOut(t))];
  return (
    <div className="panel templates">
      {list.map((t) => <Fragment key={t.id}>
        <button className="template" aria-pressed={t.id === template} onClick={() => chooseTemplate(t.id)}>
          <span className="rhythm" aria-hidden="true">{t.shots.map((s, k) => <i key={k} style={{ flexGrow: s.beats }} />)}</span>
          <b>{t.name}</b><span>{t.about}</span>
          <span>{slots(t).length} photos{track && `, ${Math.round((beatsNeeded(t, track.beats) * 60) / track.beats.bpm)} seconds`}{track && order.indexOf(t) < 2 && fit(t, track.beats) > 0.5 && <em>Fits this song</em>}</span>
          {cutsOut(t) && <span className="tag">Cuts out the subject</span>}
        </button>
        {t.words && t.id === template && <label className="words"><span>Words</span><input value={words} placeholder={t.words} maxLength={80} autoComplete="off" onChange={(e) => setWords(e.target.value)} /></label>}
      </Fragment>)}
    </div>
  );
}

function PhotosPanel({ onAdd }: { onAdd: (replace?: number) => void }) {
  const items = useVideo((s) => s.items), template = useVideo((s) => s.template), look = useVideo((s) => s.look), t = TEMPLATES.find((x) => x.id === template)!, needs = slots(t), missing = needs.length - items.length, cuts = cutsOut(t), unclear = cuts ? items.flatMap((it, i) => (it.subject === null ? [i + 1] : [])) : [];
  const looks = [{ key: '', name: 'Original' }, ...[...new Set([t.look, ...TEMPLATES.map((x) => x.look)])].map((id) => ({ key: id, name: PRESETS.get(id)!.name }))];
  const more = (el: HTMLElement, i: number) => { const r = el.getBoundingClientRect(), { id } = items[i]; openMenu([{ label: 'Replace', run: () => onAdd(id) }, i > 0 && { label: 'Move earlier', run: () => movePhoto(id, -1) }, i < items.length - 1 && { label: 'Move later', run: () => movePhoto(id, 1) }, cuts && !!items[i].subject && { label: items[i].whole ? 'Cut out the subject' : 'Keep the background', run: () => keepWhole(id, !items[i].whole) }, { label: 'Remove', run: () => removePhoto(id) }], r.left, r.bottom + 6); };
  return (
    <div className="panel photos-panel">
      <p className="caption-line" role="status">{!items.length ? `Add ${needs.length} photos: ${shoppingList(t)}.` : missing > 0 ? `${items.length} of ${needs.length} added. They repeat until you add ${missing} more.` : missing < 0 ? `${needs.length} photos used. The last ${-missing} ${missing === -1 ? 'is' : 'are'} spare.` : `All ${needs.length} photos are in.`}{cuts && (unclear.length ? ` No clear subject in ${unclear.length === 1 ? 'photo' : 'photos'} ${unclear.join(', ')}, so ${unclear.length === 1 ? 'it stays' : 'they stay'} whole.` : missing > 0 && ' One clear person or object works best.')}</p>
      <div className="slots">
        {Array.from({ length: Math.max(needs.length, items.length) }, (_, i) => items[i]
          ? <button key={items[i].id} className="slot" aria-label={`Photo ${i + 1}, ${items[i].file.name}`} aria-haspopup="menu" data-spare={i >= needs.length || undefined} onClick={(e) => more(e.currentTarget, i)}><Thumb item={items[i]} /><b>{i + 1}</b></button>
          : <button key={`empty${i}`} className="slot" onClick={() => onAdd()}><b>{i + 1}</b><span>{needs[i]}</span></button>)}
        {missing <= 0 && <button className="slot" onClick={() => onAdd()}><span>Add more</span></button>}
      </div>
      <Chips label="Look" value={(look === undefined ? t.look : look) ?? ''} items={looks} onPick={(k) => chooseLook(k || null)} />
    </div>
  );
}
function Thumb({ item }: { item: ReturnType<typeof get>['items'][number] }) {
  const ref = useRef<HTMLCanvasElement>(null), template = useVideo((s) => s.template);
  useEffect(() => {
    const c = ref.current!, { image, focus, subject } = plateOf(item), side = Math.min(image.width, image.height); c.width = c.height = 168;
    const x = c.getContext('2d')!, draw = (i: CanvasImageSource) => x.drawImage(i, Math.min(image.width - side, Math.max(0, focus[0] * image.width - side / 2)), Math.min(image.height - side, Math.max(0, focus[1] * image.height - side / 2)), side, side, 0, 0, 168, 168);
    draw(image); if (subject) { x.fillStyle = 'rgb(28 28 30 / .72)'; x.fillRect(0, 0, 168, 168); draw(layers(image, subject).front); } // the subject stays lit, to show what will be cut out
  }, [item, template]);
  return <canvas ref={ref} aria-hidden="true" />;
}

function SaveVideo({ onClose }: { onClose: () => void }) {
  const [sound, setSound] = useState(true), [done, setDone] = useState<number | null>(null), [ready, setReady] = useState<File | null>(null), [problem, setProblem] = useState(''), stop = useRef(new AbortController()), line = timeline()!, { track } = get();
  useEffect(() => { const c = stop.current; return () => c.abort(); }, []);
  const go = async () => {
    const { signal } = stop.current; if (done !== null) return; setProblem('');
    try {
      let file = ready;
      if (!file) { setDone(0); await cutOut(); signal.throwIfAborted(); const blob = await makeVideo(line, sources(), sound ? soundOf() : null, setDone, signal); file = new File([blob], `${templateOf().name} - Lightly.mp4`, { type: 'video/mp4' }); }
      const how = await deliver([file]); if (signal.aborted) return;
      if (how === 'saved') { onClose(); toast('Video saved'); return; }
      setReady(file);
    } catch (e) { if (signal.aborted) return; console.warn(e); setProblem(e instanceof CannotMake ? e.message : 'The video could not be made. Close other apps or tabs and try again.'); }
    setDone(null);
  };
  return (
    <Dialog title="Save video" onSubmit={() => void go()} onClose={onClose}>
      <fieldset className="segments" disabled={done !== null}>
        <legend className="hidden">Sound</legend>
        {([['With music', true], ['Without sound', false]] as const).map(([name, v]) => <label key={name}><input type="radio" name="sound" checked={v === sound} onChange={() => { setSound(v); setReady(null); }} /><span>{name}</span></label>)}
      </fieldset>
      <p aria-live="polite">{problem || <>MP4, {WIDTH} × {HEIGHT}, {Math.round(line.length)} seconds, for Reels and Stories. {sound ? track?.own && 'Only share songs you have the right to use.' : track?.own ? `To add this song in Instagram, start it at ${clock(line.start)}.${String(Math.floor((line.start % 1) * 10))}.` : 'Sample songs are not on Instagram, so save with music to keep this one.'}</>}</p>
      {done !== null && <progress value={done} max={1} aria-label="Making the video" />}
      <div className="end"><button type="button" onClick={onClose}>Cancel</button><button className="primary" autoFocus disabled={done !== null}>{done !== null ? `Making… ${Math.round(done * 100)}%` : ready ? 'Share video' : 'Make video'}</button></div>
    </Dialog>
  );
}

export default function VideoMaker() {
  const tab = useVideo((s) => s.tab), track = useVideo((s) => s.track), count = useVideo((s) => s.items.length), [saving, setSaving] = useState(false), photoInput = useRef<HTMLInputElement>(null), songInput = useRef<HTMLInputElement>(null), replace = useRef<number | undefined>(undefined), tabs = useRef<HTMLDivElement>(null);
  const add = (id?: number) => { replace.current = id; photoInput.current!.multiple = id === undefined; photoInput.current!.click(); };
  useEffect(() => {
    if (!get().track) void chooseSample(SAMPLES[0].id, false);
    takers.files = takeVideoFiles; const hide = () => { if (document.hidden) stopVideo(); }; document.addEventListener('visibilitychange', hide);
    return () => { takers.files = null; document.removeEventListener('visibilitychange', hide); stopVideo(); };
  }, []);
  const key = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (!d) return; const i = (TABS.findIndex((t) => t[0] === tab) + d) % 3; set({ tab: TABS[i][0] }); (tabs.current!.children[i] as HTMLElement).focus(); };
  return (
    <main className="editor video">
      <header>
        <button className="round" aria-label="Library" onClick={() => setApp({ view: 'library' })}><Icon name="back" /></button><h1>Video</h1>
        <button className="primary" disabled={!track || !count} onClick={() => { stopVideo(); setSaving(true); }}>Save</button>
      </header>
      <Screen />
      <aside className="side">
        <div className="tabs" role="tablist" aria-label="Steps" ref={tabs} onKeyDown={key}>{TABS.map(([k, name]) => <button key={k} role="tab" aria-selected={k === tab} tabIndex={k === tab ? 0 : -1} onClick={() => set({ tab: k })}>{name}</button>)}</div>
        {tab === 'music' ? <MusicPanel onChoose={() => songInput.current!.click()} /> : tab === 'template' ? <TemplatePanel /> : <PhotosPanel onAdd={add} />}
      </aside>
      <input id="video-photos" ref={photoInput} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void addPhotos(f, replace.current); replace.current = undefined; }} />
      <input id="video-song" ref={songInput} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void chooseFile(f); }} />
      {saving && <SaveVideo onClose={() => setSaving(false)} />}
    </main>
  );
}
