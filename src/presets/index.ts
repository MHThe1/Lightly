import type { Preset } from '../lightroom/convert';
import { AESTHETIC } from './aesthetic';
import { BRILLIANT } from './brilliant';
import { CINEMA } from './cinema';
import { DARK } from './dark';
import { FILM } from './film';
import { GOLDEN } from './golden';
import { LUXE } from './luxe';
import { MONO } from './mono';
import { STREET } from './street';
import { TRAVEL } from './travel';

export interface Collection { name: string; presets: Preset[] }
const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-');

export const COLLECTIONS: Collection[] = Object.entries({
  Brilliant: BRILLIANT, Street: STREET, Luxe: LUXE, Aesthetic: AESTHETIC, Dark: DARK, Film: FILM, Cinema: CINEMA, Golden: GOLDEN, Travel: TRAVEL, Mono: MONO,
}).map(([name, looks]) => ({ name, presets: looks.map((l) => ({ ...l, id: `${slug(name)}/${slug(l.name)}`, group: name })) }));
