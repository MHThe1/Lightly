import { foldIntoCurve } from '../model/curve';
import { DEFAULTS, MIXER, RANGES, type Settings } from '../model/settings';
import { convert, CURVE_NAMES, HEADER, MIXER_NAMES, NotAPreset, PARAMETRIC_NAMES, SCALAR_NAMES, uuidOf, WHEEL_NAMES, type Preset, type ReadResult, type Source } from './convert';

export { NotAPreset, type Preset, type ReadResult } from './convert';

const CRS = 'http://ns.adobe.com/camera-raw-settings/1.0/';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const OURS = new Set<string>([...Object.values(CURVE_NAMES), 'ToneCurve', 'ToneCurveRed', 'ToneCurveGreen', 'ToneCurveBlue', 'Name', 'Group', 'ShortName', 'SortName', 'Description']);
const SEPARATE = '<x:xmpmeta';

/** Pulls the XMP out of text that may have other things around it. */
export function packet(text: string): string | null {
  const from = text.indexOf(SEPARATE), end = '</x:xmpmeta>', to = text.indexOf(end, from);
  return from < 0 || to < 0 ? null : text.slice(from, to + end.length);
}

export function readXmp(text: string, fileName = 'Imported preset'): ReadResult {
  const xml = packet(text); if (!xml) throw new NotAPreset();
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new NotAPreset('The file is damaged');
  const root = doc.getElementsByTagNameNS(RDF, 'RDF')[0];
  const src: Source = { values: new Map(), lists: new Map(), parts: new Map(), xml: '' }, texts = new Map<string, string>();

  for (const d of [...(root?.children ?? [])].filter((c) => c.localName === 'Description')) {
    for (const a of [...d.attributes]) if (a.namespaceURI === CRS) src.values.set(a.localName, a.value);
    for (const el of [...d.children].filter((c) => c.namespaceURI === CRS)) {
      const key = el.localName, items = [...el.getElementsByTagNameNS(RDF, 'li')];
      if (!el.children.length && ![...el.attributes].some((a) => a.namespaceURI === CRS)) { if (!el.attributes.length || el.textContent) src.values.set(key, el.textContent ?? ''); continue; }
      const kind = el.children[0]?.localName;
      if (kind === 'Alt') { texts.set(key, (items.find((i) => i.getAttribute('xml:lang') === 'x-default') ?? items[0])?.textContent ?? ''); }
      else if (kind === 'Seq' && items.every((i) => !i.children.length && !i.getAttributeNS(CRS, 'What'))) src.lists.set(key, items.map((i) => i.textContent ?? ''));
      else src.parts.set(key, el.getAttributeNS(CRS, 'Name') || el.children[0]?.getAttributeNS(CRS, 'Name') || [...el.getElementsByTagNameNS(CRS, 'Name')][0]?.textContent || '');
      if (!OURS.has(key)) src.xml += new XMLSerializer().serializeToString(el);
    }
  }
  return convert(src, texts.get('Name')?.trim() || fileName, texts.get('Group')?.trim() || 'Imported');
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const signed = (v: number, digits = 0) => { const t = v.toFixed(digits); return v > 0 && Number(t) !== 0 ? `+${t}` : t.replace(/^-(0(\.0+)?)$/, '$1'); };
const alt = (tag: string, text: string) => `   <crs:${tag}>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${escape(text)}</rdf:li>\n    </rdf:Alt>\n   </crs:${tag}>\n`;

export function writeXmp(p: Preset): string {
  const s = p.settings, a: Record<string, string> = { ...HEADER, UUID: uuidOf(p.id), ...p.extras?.attrs };
  for (const [key, name] of Object.entries(SCALAR_NAMES) as [keyof typeof SCALAR_NAMES, string][]) {
    const v = s[key]; if (v === undefined) continue;
    a[name] = key === 'exposure' ? signed(v, 2) : key === 'sharpenRadius' ? signed(v, 1) : RANGES[key][0] < 0 ? signed(v) : v.toFixed(0);
  }
  if (s.mono !== undefined) a.ConvertToGrayscale = s.mono >= 0.5 ? 'True' : 'False';
  for (const [key, prefix] of Object.entries(MIXER_NAMES) as [keyof typeof MIXER_NAMES, string][])
    s[key]?.forEach((v, i) => { a[prefix + MIXER[i]] = signed(v); });
  if (s.grade) {
    for (const w of ['shadow', 'mid', 'high', 'global'] as const) {
      a[WHEEL_NAMES[w].h] = s.grade[w].h.toFixed(0); a[WHEEL_NAMES[w].s] = s.grade[w].s.toFixed(0); a[WHEEL_NAMES[w].l] = signed(s.grade[w].l);
    }
    a.ColorGradeBlending = s.grade.blend.toFixed(0); a.SplitToningBalance = signed(s.grade.balance);
  }
  if (s.parametric) for (const [k, name] of Object.entries(PARAMETRIC_NAMES) as [keyof typeof PARAMETRIC_NAMES, string][]) a[name] = k.startsWith('split') ? s.parametric[k].toFixed(0) : signed(s.parametric[k]);

  const folded = s.brightness || s.fade;
  const curves: Settings['curves'] | undefined = s.curves || folded
    ? { ...(s.curves ?? DEFAULTS.curves), all: foldIntoCurve((s.curves ?? DEFAULTS.curves).all, s.brightness ?? 0, s.fade ?? 0) } : undefined;
  const curveXml = !curves ? '' : (Object.keys(CURVE_NAMES) as (keyof typeof CURVE_NAMES)[]).map((k) =>
    `   <crs:${CURVE_NAMES[k]}>\n    <rdf:Seq>\n${curves[k].map(([x, y]) => `     <rdf:li>${Math.round(x)}, ${Math.round(y)}</rdf:li>\n`).join('')}    </rdf:Seq>\n   </crs:${CURVE_NAMES[k]}>\n`).join('');

  return `<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Lightly">
 <rdf:RDF xmlns:rdf="${RDF}">
  <rdf:Description rdf:about=""
    xmlns:crs="${CRS}"
${Object.entries(a).map(([k, v]) => `   crs:${k}="${escape(v)}"`).join('\n')}>
${alt('Name', p.name)}${alt('Group', p.group)}${curveXml}${p.extras?.xml ? `${p.extras.xml}\n` : ''}  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
`;
}
