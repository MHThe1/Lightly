// Lightroom's older preset format is a Lua table. This reads the data and never runs it.
import { convert, NotAPreset, type ReadResult, type Source } from './convert';

type Lua = string | number | boolean | Lua[] | { [key: string]: Lua };

function parse(text: string): Lua {
  const token = /\s*(?:--[^\n]*\n\s*)*(?:"((?:\\[\s\S]|[^"\\])*)"|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*)|([{}[\]=,;]))/y;
  type Token = { str?: string; num?: number; word?: string; sign?: string };
  const next = (): Token => {
    const m = token.exec(text); if (!m) throw new NotAPreset('The file is damaged');
    if (m[1] !== undefined) return { str: m[1].replace(/\\([\s\S])/g, (_, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : c)) };
    return m[2] !== undefined ? { num: Number(m[2]) } : m[3] ? { word: m[3] } : { sign: m[4] };
  };
  const peek = () => { const at = token.lastIndex, t = next(); token.lastIndex = at; return t; };
  const expect = (s: string) => { if (next().sign !== s) throw new NotAPreset('The file is damaged'); };
  const value = (depth: number): Lua => {
    const t = next();
    if (t.str !== undefined) return t.str;
    if (t.num !== undefined) return t.num;
    if (t.word) return t.word === 'true' ? true : t.word === 'false' ? false : '';
    if (t.sign !== '{' || depth > 40) throw new NotAPreset('The file is damaged');
    const list: Lua[] = [], map: { [key: string]: Lua } = Object.create(null);
    while (peek().sign !== '}') {
      const at = token.lastIndex, first = next();
      if (first.sign === '[') { const k = next(); expect(']'); expect('='); map[String(k.str ?? k.num)] = value(depth + 1); }
      else if (first.word && peek().sign === '=') { next(); map[first.word] = value(depth + 1); }
      else { token.lastIndex = at; list.push(value(depth + 1)); }
      if ([',', ';'].includes(peek().sign ?? '')) next();
    }
    next();
    return list.length ? list : map;
  };
  if (next().word !== 's') throw new NotAPreset();
  expect('=');
  return value(0);
}

const table = (v: Lua | undefined) => (v && typeof v === 'object' && !Array.isArray(v) ? v : undefined);

export function readLrtemplate(text: string, fileName = 'Imported preset'): ReadResult {
  const root = table(parse(text.replace(/^\uFEFF/, ''))), body = table(root?.value), settings = table(body?.settings);
  if (!root || !settings) throw new NotAPreset();
  const src: Source = { values: new Map(), lists: new Map(), parts: new Map(), xml: '' };
  const uuid = body?.uuid ?? root.id; if (typeof uuid === 'string') src.values.set('UUID', uuid);
  for (const [k, v] of Object.entries(settings)) {
    if (typeof v !== 'object') src.values.set(k, typeof v === 'boolean' ? (v ? 'True' : 'False') : String(v));
    else if (Array.isArray(v) && v.every((x) => typeof x === 'number')) src.lists.set(k, v.flatMap((x, i) => (i % 2 ? [] : [`${x}, ${v[i + 1]}`])));
    else if (Object.keys(v).length) src.parts.set(k, String(table(v)?.Name ?? ''));
  }
  const named = [root.title, root.internalName].find((n) => typeof n === 'string' && n && !n.startsWith('$$$')) as string | undefined;
  return convert(src, named ?? fileName, 'Imported');
}
