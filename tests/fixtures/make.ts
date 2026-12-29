import { DEFAULTS, RANGES, SCALARS, type Settings } from '../../src/model/settings';

export const NS = 'xmlns:x="adobe:ns:meta/" xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"';
export const attrs = (o: Record<string, string | number>) => Object.entries(o).map(([k, v]) => `crs:${k}="${v}"`).join('\n   ');
export const alt = (tag: string, text: string) => `<crs:${tag}><rdf:Alt><rdf:li xml:lang="x-default">${text}</rdf:li></rdf:Alt></crs:${tag}>`;
export const xmp = (a: Record<string, string | number>, children = '') =>
  `<x:xmpmeta ${NS} x:xmptk="Adobe XMP Core 7.0"><rdf:RDF><rdf:Description rdf:about=""\n   ${attrs(a)}>${children}</rdf:Description></rdf:RDF></x:xmpmeta>`;
/** The same preset, with every value written as a child element. */
export const xmpElements = (a: Record<string, string | number>, children = '') =>
  `<x:xmpmeta ${NS}><rdf:RDF><rdf:Description rdf:about="">${Object.entries(a).map(([k, v]) => `<crs:${k}>${v}</crs:${k}>`).join('')}${children}</rdf:Description></rdf:RDF></x:xmpmeta>`;

/** Every setting Lightroom also has, at a value that isn't its default. */
export function everything(): Partial<Settings> {
  const s: Partial<Settings> = {};
  SCALARS.forEach((k, i) => {
    if (k === 'brightness' || k === 'fade') return;
    s[k] = k === 'exposure' ? -1.35 : k === 'sharpenRadius' ? 1.7 : k === 'mono' ? 1 : Math.min(RANGES[k][1], 11 + i);
  });
  const eight = (n: number) => [n, -n, n + 1, -n - 1, n + 2, -n - 2, n + 3, -n - 3];
  return {
    ...s, hue: eight(5), sat: eight(15), lum: eight(25), gray: eight(35),
    grade: { shadow: { h: 220, s: 30, l: -5 }, mid: { h: 40, s: 12, l: 3 }, high: { h: 48, s: 22, l: 7 }, global: { h: 10, s: 4, l: -2 }, blend: 65, balance: -20 },
    parametric: { shadows: 10, darks: -12, lights: 14, highlights: -16, split1: 20, split2: 45, split3: 80 },
    curves: { all: [[0, 12], [60, 52], [190, 205], [255, 246]], r: [[0, 0], [128, 132], [255, 255]], g: DEFAULTS.curves.g, b: [[0, 8], [255, 240]] },
  };
}
