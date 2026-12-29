import { expect, test } from 'vitest';
import { NotAPreset, readXmp, writeXmp } from '../../src/lightroom/xmp';
import { DEFAULTS } from '../../src/model/settings';
import { alt, everything, xmp, xmpElements } from '../fixtures/make';

const basics = {
  PresetType: 'Normal', UUID: '0123456789ABCDEF0123456789ABCDEF', ProcessVersion: '11.0', Exposure2012: '+0.50', Contrast2012: '+22',
  Highlights2012: -38, IncrementalTemperature: '+12', HueAdjustmentBlue: -6, SplitToningShadowHue: 220, SplitToningShadowSaturation: 30,
};
const names = alt('Name', 'Moody &amp; Dark') + alt('Group', 'My Pack');

test('reads names, group, id and values', () => {
  const { preset, notShown } = readXmp(xmp(basics, names));
  expect(preset).toMatchObject({ id: '0123456789ABCDEF0123456789ABCDEF', name: 'Moody & Dark', group: 'My Pack' });
  expect(preset.settings).toMatchObject({ exposure: 0.5, contrast: 22, highlights: -38, temp: 12 });
  expect(preset.settings.hue).toEqual([0, 0, 0, 0, 0, -6, 0, 0]);
  expect(preset.settings.grade?.shadow).toEqual({ h: 220, s: 30, l: 0 });
  expect(preset.settings).not.toHaveProperty('shadows');
  expect(notShown).toEqual([]);
});
test('values written as elements read the same as attributes', () => {
  expect(readXmp(xmpElements(basics, names)).preset).toEqual(readXmp(xmp(basics, names)).preset);
});
test('reads curves', () => {
  const curve = '<crs:ToneCurvePV2012><rdf:Seq><rdf:li>0, 20</rdf:li><rdf:li>128, 130</rdf:li><rdf:li>255, 240</rdf:li></rdf:Seq></crs:ToneCurvePV2012>';
  expect(readXmp(xmp(basics, names + curve)).preset.settings.curves).toEqual({ ...DEFAULTS.curves, all: [[0, 20], [128, 130], [255, 240]] });
});
test('every setting survives export and import', () => {
  const p = { id: 'dark/midnight', name: 'Midnight', group: 'Dark', settings: everything() };
  const back = readXmp(writeXmp(p)).preset;
  expect(back.settings).toEqual(p.settings);
  expect([back.name, back.group, back.extras]).toEqual(['Midnight', 'Dark', undefined]);
  expect(back.id).toMatch(/^[0-9A-F]{32}$/);
  expect(readXmp(writeXmp(back)).preset).toEqual(back);
});
test('unusual names survive', () => {
  const name = `Tom & "Ana" <3 'gold' 🌅`;
  expect(readXmp(writeXmp({ id: 'a', name, group: 'A & B', settings: { contrast: 1 } })).preset).toMatchObject({ name, group: 'A & B' });
});
test('a fixed white balance is reported and kept, not applied', () => {
  const { preset, notShown } = readXmp(xmp({ ...basics, IncrementalTemperature: 0, Temperature: 6500, Tint: '+12', WhiteBalance: 'Custom' }, names));
  expect([preset.settings.temp, preset.settings.tint]).toEqual([0, undefined]);
  expect(notShown).toEqual(['Fixed white balance']);
  expect(writeXmp(preset)).toContain('crs:Temperature="6500"');
});
test('an Adobe profile is reported and written back', () => {
  const look = '<crs:Look><rdf:Description crs:Name="Artistic 02" crs:Amount="1"><crs:Group><rdf:Alt><rdf:li xml:lang="x-default">Artistic</rdf:li></rdf:Alt></crs:Group></rdf:Description></crs:Look>';
  const { preset, notShown } = readXmp(xmp(basics, names + look));
  expect(preset.group).toBe('My Pack');
  expect(notShown).toEqual(['Adobe profile']);
  const again = readXmp(writeXmp(preset));
  expect(again.notShown).toEqual(['Adobe profile']);
  expect(writeXmp(preset)).toContain('Artistic 02');
});
test('the standard Adobe Color profile is not worth a warning', () => {
  expect(readXmp(xmp(basics, names + '<crs:Look><rdf:Description crs:Name="Adobe Color"/></crs:Look>')).notShown).toEqual([]);
});
test('masks are reported', () => {
  const masks = '<crs:MaskGroupBasedCorrections><rdf:Seq><rdf:li crs:What="Correction"/></rdf:Seq></crs:MaskGroupBasedCorrections>';
  expect(readXmp(xmp(basics, names + masks)).notShown).toEqual(['Masks']);
});
test('older split toning blends the way it used to', () => {
  expect(readXmp(xmp(basics, names)).preset.settings.grade?.blend).toBe(100);
  expect(readXmp(xmp({ ...basics, ColorGradeBlending: 40 }, names)).preset.settings.grade?.blend).toBe(40);
});
test('settings from old Lightroom versions are converted and flagged', () => {
  const { preset, notShown } = readXmp(xmp({ ProcessVersion: '5.7', Exposure: '+0.30', Contrast: 40, FillLight: 20, HighlightRecovery: 30, Clarity: 15 }, names));
  expect(preset.settings).toMatchObject({ exposure: 0.3, contrast: 40, shadows: 20, highlights: -30, clarity: 15 });
  expect(notShown).toEqual(['Made for an old Lightroom version']);
});
test('fade and brightness become part of the exported curve', () => {
  const all = (settings: object) => readXmp(writeXmp({ id: 'a', name: 'a', group: 'g', settings })).preset.settings.curves!.all;
  expect(all({ fade: 40 })[0][1]).toBeGreaterThan(5);
  const mid = all({ brightness: 50 }).find((p) => p[0] === 128)!;
  expect(mid[1]).toBeGreaterThan(140);
});
test('a photo sidecar without a preset name uses the file name', () => {
  expect(readXmp(xmp({ Exposure2012: '+1.00' }), 'IMG_0042').preset).toMatchObject({ name: 'IMG_0042', group: 'Imported' });
});
test('other files are refused', () => {
  for (const text of ['', 'hello', '<html><body>hi</body></html>', xmp({}, ''), '<x:xmpmeta']) expect(() => readXmp(text), text).toThrow(NotAPreset);
});
test('damaged numbers are skipped, and wild ones clamped', () => {
  expect(readXmp(xmp({ ...basics, Contrast2012: 'abc', Exposure2012: '99' }, names)).preset.settings).toMatchObject({ exposure: 5 });
  expect(readXmp(xmp({ ...basics, Contrast2012: 'abc' }, names)).preset.settings).not.toHaveProperty('contrast');
});
test('an old preset is exported as a current one', () => {
  const out = writeXmp(readXmp(xmp({ ProcessVersion: '5.7', Exposure: '0.50', FillLight: 20 })).preset);
  expect(out).toContain('crs:Exposure2012="+0.50"'); expect(out).not.toContain('ProcessVersion="5.7"');
});
test('a profile written in the short form is reported and kept', () => {
  const r = readXmp(xmp({ Contrast2012: 5 }, '<crs:Look crs:Name="Artistic 02" crs:Amount="1"/>'));
  expect(r.notShown).toContain('Adobe profile'); expect(writeXmp(r.preset)).toContain('Artistic 02');
});
