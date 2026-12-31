// A template is a list of shots counted in beats. The song decides how long a beat is.
export type Move = 'in' | 'out' | 'left' | 'right' | 'up' | 'still';
/** With `arrive` the subject leaps in first, and its background follows on the beat. */
export type Enter = 'cut' | 'flash' | 'fade' | 'slide' | 'whip' | 'zoom' | 'arrive';
/** Effects that cut out the subject: `depth` moves it apart from its background, `card` lets it break out of a framed photo, `word` also puts a word between them, `splash` keeps color only on it, and `pop` takes the background away. */
export type Fx = 'depth' | 'card' | 'word' | 'splash' | 'pop';
/** `split` stacks two photos; `frame` sets one on a soft copy of itself. */
export type Layout = 'full' | 'split' | 'frame';
export type Kind = 'Wide shot' | 'Close-up' | 'Detail' | 'Portrait' | 'Action' | 'Any photo';
export interface Shot { beats: number; needs: Kind[]; layout: Layout; move: Move; enter: Enter; fx?: Fx }
export interface Template {
  id: string; name: string; about: string;
  /** The built-in preset it wears. */
  look: string;
  /** Seconds one count feels right at; a song's beat is halved or doubled to come close. */
  pace: number;
  /** How driving a song it wants, 0 to 1. */
  energy: number;
  /** How much the picture jumps on each beat. */
  pulse: number;
  shots: Shot[];
  /** The words it shows until others are typed. */
  words?: string;
  /** Backgrounds for cut-outs, and outlines that light up on the beat. */
  colors?: string[]; glow?: string[];
}
const shot = (beats: number, needs: Kind | Kind[], move: Move, enter: Enter = 'cut', layout: Layout = 'full'): Shot => ({ beats, needs: [needs].flat(), layout, move, enter });

const cut = (beats: number, needs: Kind, fx: Fx, move: Move, enter: Enter = 'cut'): Shot => ({ ...shot(beats, needs, move, enter), fx });

export const TEMPLATES: Template[] = [
  { id: 'pop-3d', name: '3D Pop', about: 'Subjects leap out of their photos', look: 'brilliant/pop', pace: 0.5, energy: 0.7, pulse: 0.03, shots: [
    cut(4, 'Portrait', 'card', 'in'), cut(2, 'Action', 'depth', 'left', 'arrive'), cut(2, 'Portrait', 'card', 'in', 'arrive'), cut(2, 'Close-up', 'depth', 'in', 'arrive'),
    cut(2, 'Action', 'card', 'in', 'arrive'), cut(4, 'Portrait', 'depth', 'in', 'arrive')] },
  { id: 'big-words', name: 'Big Words', about: 'Your words, behind the subject', look: 'cinema/blockbuster', pace: 0.5, energy: 0.6, pulse: 0.02, words: 'This is my best life', shots: [
    cut(4, 'Portrait', 'word', 'in'), cut(2, 'Portrait', 'word', 'out', 'flash'), cut(2, 'Action', 'word', 'in', 'flash'), cut(2, 'Portrait', 'word', 'out', 'flash'), cut(2, 'Close-up', 'depth', 'left', 'arrive'),
    cut(4, 'Portrait', 'word', 'in', 'arrive')] },
  { id: 'cut-paste', name: 'Cut & Paste', about: 'Backgrounds gone, stickers dance', look: 'brilliant/vivid', pace: 0.46, energy: 0.75, pulse: 0.05, colors: ['#ff4d2e', '#ffc21a', '#2f5bff', '#ff6fb5', '#12a866'], shots: [
    cut(4, 'Portrait', 'pop', 'in'), cut(2, 'Action', 'pop', 'in', 'arrive'), cut(2, 'Portrait', 'pop', 'in', 'arrive'), cut(2, 'Any photo', 'pop', 'in'), cut(2, 'Action', 'pop', 'in', 'arrive'), cut(4, 'Portrait', 'pop', 'in', 'arrive')] },
  { id: 'only-color', name: 'Only Color', about: 'The world goes gray, the subject stays', look: 'brilliant/vivid', pace: 0.55, energy: 0.55, pulse: 0.02, shots: [
    cut(4, 'Portrait', 'splash', 'in'), cut(4, 'Action', 'splash', 'out', 'flash'), cut(2, 'Close-up', 'splash', 'left', 'arrive'), cut(2, 'Portrait', 'splash', 'right', 'arrive'), cut(4, 'Portrait', 'splash', 'in', 'flash')] },
  { id: 'neon', name: 'Neon Pulse', about: 'Outlines that light up on the beat', look: 'street/tokyo', pace: 0.44, energy: 0.9, pulse: 0.05, glow: ['#ff2bd6', '#19e3ff', '#b6ff2e'], shots: [
    cut(4, 'Portrait', 'depth', 'in'), cut(2, 'Action', 'depth', 'out', 'arrive'), cut(2, 'Close-up', 'depth', 'in', 'whip'), cut(1, 'Action', 'depth', 'left', 'flash'), cut(1, 'Portrait', 'depth', 'right', 'flash'),
    cut(2, 'Action', 'depth', 'in', 'arrive'), cut(4, 'Portrait', 'depth', 'out', 'arrive')] },
  { id: 'beat-drop', name: 'Beat Drop', about: 'Fast cuts that hit hard', look: 'street/wet-asphalt', pace: 0.48, energy: 0.8, pulse: 0.05, shots: [
    shot(2, 'Wide shot', 'in'), shot(2, 'Portrait', 'out', 'flash'), shot(1, 'Close-up', 'in'), shot(1, 'Detail', 'out'), shot(1, 'Action', 'in'), shot(1, 'Close-up', 'out'),
    shot(2, 'Wide shot', 'in', 'flash'), shot(1, 'Detail', 'left'), shot(1, 'Action', 'right'), shot(1, 'Close-up', 'in'), shot(1, 'Detail', 'out'), shot(2, 'Portrait', 'in', 'flash')] },
  { id: 'car-edit', name: 'Night Drive', about: 'Cinematic, for cars and city nights', look: 'street/tokyo', pace: 0.44, energy: 0.85, pulse: 0.07, shots: [
    shot(4, 'Wide shot', 'in'), shot(1, 'Detail', 'left', 'flash'), shot(1, 'Detail', 'right'), shot(2, 'Close-up', 'in', 'whip'), shot(2, 'Action', 'left', 'whip'),
    shot(1, 'Detail', 'in', 'flash'), shot(1, 'Close-up', 'out'), shot(4, 'Wide shot', 'out', 'zoom')] },
  { id: 'magazine', name: 'Magazine', about: 'Clean pairs and big portraits', look: 'luxe/editorial', pace: 0.5, energy: 0.6, pulse: 0.02, shots: [
    shot(4, 'Portrait', 'in'), shot(2, ['Detail', 'Close-up'], 'still', 'slide', 'split'), shot(2, 'Portrait', 'out'), shot(2, ['Close-up', 'Detail'], 'still', 'slide', 'split'),
    shot(2, 'Wide shot', 'in'), shot(4, 'Portrait', 'out', 'zoom')] },
  { id: 'photo-dump', name: 'Photo Dump', about: 'Framed photos, any order', look: 'luxe/paris', pace: 0.55, energy: 0.5, pulse: 0.025, shots:
    Array.from({ length: 10 }, (_, i) => shot(2, 'Any photo', i % 2 ? 'out' : 'in', i % 5 ? 'cut' : 'zoom', 'frame')) },
  { id: 'travel', name: 'Travel Diary', about: 'Moves from place to place', look: 'luxe/bali', pace: 0.58, energy: 0.5, pulse: 0.015, shots: [
    shot(4, 'Wide shot', 'right'), shot(2, 'Detail', 'in', 'whip'), shot(2, 'Portrait', 'left', 'whip'), shot(2, ['Detail', 'Detail'], 'still', 'slide', 'split'), shot(2, 'Action', 'right', 'whip'),
    shot(4, 'Wide shot', 'left', 'fade'), shot(4, 'Wide shot', 'out', 'fade')] },
  { id: 'slow-burn', name: 'Slow Burn', about: 'Long looks and soft fades', look: 'luxe/old-money', pace: 0.72, energy: 0.3, pulse: 0, shots: [
    shot(4, 'Wide shot', 'in'), shot(4, 'Portrait', 'out', 'fade'), shot(4, 'Close-up', 'in', 'fade'), shot(4, 'Detail', 'left', 'fade'), shot(4, 'Portrait', 'in', 'fade'), shot(4, 'Wide shot', 'out', 'fade')] },
];

/** Whether it needs the subjects cut out. */
export const cutsOut = (t: Template) => t.shots.some((s) => s.fx);
export const countBeats = (t: Template) => t.shots.reduce((n, s) => n + s.beats, 0);
/** One entry for each photo the template has room for. */
export const slots = (t: Template): Kind[] => t.shots.flatMap((s) => s.needs);
/** "3 wide shots, 2 portraits and 1 close-up" */
export function shoppingList(t: Template): string {
  const count = new Map<Kind, number>(); for (const k of slots(t)) count.set(k, (count.get(k) ?? 0) + 1);
  if (count.get('Any photo') === slots(t).length) return `${slots(t).length} photos of anything`;
  const parts = [...count].sort((a, b) => b[1] - a[1]).map(([k, n]) => (k === 'Action' ? `${n} in action` : k === 'Any photo' ? `${n} of anything` : `${n} ${k.toLowerCase()}${n > 1 ? 's' : ''}`));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
}
