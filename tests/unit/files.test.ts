import { strToU8, unzipSync, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { exportZip, fileNames, importFiles } from '../../src/lightroom/files';
import { readLrtemplate } from '../../src/lightroom/lrtemplate';
import { alt, xmp } from '../fixtures/make';

const preset = (name: string, contrast = 10) => xmp({ PresetType: 'Normal', Contrast2012: contrast }, alt('Name', name) + alt('Group', 'Pack'));
const file = (name: string, data: string | Uint8Array) => new File([data as BlobPart], name);
const template = `s = {
	id = "9E7A2B10-1111-4222-8333-ABCDEF012345",
	internalName = "Old Film",
	title = "Old \\"Film\\" 1",
	type = "Develop",
	value = {
		settings = {
			Exposure2012 = 0.35, Contrast2012 = -12,
			ConvertToGrayscale = false,
			ToneCurvePV2012 = { 0, 18, 128, 132, 255, 240, },
			SplitToningHighlightHue = 48, SplitToningHighlightSaturation = 20,
			CameraProfile = "Adobe Standard", -- a comment
		},
		uuid = "A1B2C3D4-1111-4222-8333-ABCDEF012345",
	},
	version = 0,
}`;

test('reads an lrtemplate', () => {
  const { preset: p } = readLrtemplate(template);
  expect(p.name).toBe('Old "Film" 1');
  expect(p.settings).toMatchObject({ exposure: 0.35, contrast: -12, mono: 0 });
  expect(p.settings.curves?.all).toEqual([[0, 18], [128, 132], [255, 240]]);
  expect(p.settings.grade?.high).toEqual({ h: 48, s: 20, l: 0 });
});
test('reads the preset inside a DNG', async () => {
  const bytes = new Uint8Array([...new Uint8Array(500).fill(255), ...strToU8(preset('From DNG')), ...new Uint8Array(300)]);
  const { added } = await importFiles([file('look.dng', bytes)]);
  expect(added.map((a) => a.preset.name)).toEqual(['From DNG']);
});
test('a mixed zip imports what it can and names the rest', async () => {
  const zip = zipSync({
    'Pack/One.xmp': strToU8(preset('One')), 'Pack/Two.xmp': strToU8(preset('Two')), 'Pack/Old.lrtemplate': strToU8(template),
    '__MACOSX/Pack/._One.xmp': strToU8('junk'), 'Pack/.DS_Store': strToU8('junk'), 'Pack/Guide.pdf': strToU8('%PDF'), 'Pack/Broken.xmp': strToU8('<x:xmpmeta'),
  });
  const { added, failed } = await importFiles([file('pack.zip', zip)]);
  expect(added.map((a) => a.preset.name).sort()).toEqual(['Old "Film" 1', 'One', 'Two']);
  expect(failed.map((f) => f.file).sort()).toEqual(['Broken.xmp', 'Guide.pdf']);
});
test('a damaged zip is reported, not thrown', async () => {
  const { added, failed } = await importFiles([file('bad.zip', 'PK nope')]);
  expect([added.length, failed.length]).toEqual([0, 1]);
});
test('a zip that unpacks to far too much is refused', async () => {
  const zip = zipSync({ 'big.xmp': new Uint8Array(30_000_000) });
  const { failed } = await importFiles([file('bomb.zip', zip)]);
  expect(failed).toHaveLength(1);
});
test('presets with the same name export to different files, safe on every system', async () => {
  const p = (name: string) => ({ id: name + Math.random(), name, group: 'A/B', settings: { contrast: 1 } });
  const list = [p('Look'), p('Look'), p('look'), p('What? <1>')];
  expect(fileNames(list)).toEqual(['Look.xmp', 'Look 2.xmp', 'look 3.xmp', 'What 1.xmp']);
  const names = Object.keys(unzipSync(new Uint8Array(await exportZip(list).arrayBuffer())));
  expect(names).toEqual(['A B/Look.xmp', 'A B/Look 2.xmp', 'A B/look 3.xmp', 'A B/What 1.xmp']);
});
