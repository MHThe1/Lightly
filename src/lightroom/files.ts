import { strToU8, unzipSync, zipSync } from 'fflate';
import { NotAPreset, type Preset, type ReadResult } from './convert';
import { readLrtemplate } from './lrtemplate';
import { packet, readXmp, writeXmp } from './xmp';

export interface ImportResult { added: ReadResult[]; failed: { file: string; reason: string }[] }

const MB = 1024 * 1024, MAX_ENTRIES = 2000, MAX_UNPACKED = 200 * MB;
const maxSize = (name: string) => (/\.dng$/i.test(name) ? 100 * MB : 5 * MB);
const isJunk = (path: string) => /(^|\/)(__MACOSX\/|\.|Thumbs\.db$|desktop\.ini$)/i.test(path) || path.endsWith('/');
const baseName = (path: string) => path.split('/').pop()!;

export const isPresetFile = (name: string) => /\.(xmp|lrtemplate|dng|zip)$/i.test(name);

function readOne(path: string, bytes: Uint8Array): ReadResult {
  const file = baseName(path), title = file.replace(/\.\w+$/, '');
  if (/\.xmp$/i.test(file)) return readXmp(new TextDecoder().decode(bytes), title);
  if (/\.lrtemplate$/i.test(file)) return readLrtemplate(new TextDecoder().decode(bytes), title);
  if (/\.dng$/i.test(file)) {
    // the settings sit in a block of text inside the photo; everything else in it is ignored
    const plain = new TextDecoder('latin1').decode(bytes), found = packet(plain); if (!found) throw new NotAPreset('No preset inside this photo');
    const from = plain.indexOf(found); // one letter per byte, so positions match
    return readXmp(new TextDecoder().decode(bytes.subarray(from, from + found.length)), title);
  }
  throw new NotAPreset();
}

export async function importFiles(files: File[]): Promise<ImportResult> {
  const out: ImportResult = { added: [], failed: [] };
  const attempt = (path: string, read: () => ReadResult) => {
    try { out.added.push(read()); }
    catch (e) { out.failed.push({ file: baseName(path), reason: e instanceof NotAPreset ? e.message : 'The file could not be read' }); }
  };
  for (const f of files) {
    let bytes: Uint8Array | null; // a file that lives in the cloud may not be readable
    try { bytes = f.size > MAX_UNPACKED ? null : new Uint8Array(await f.arrayBuffer()); } catch { out.failed.push({ file: f.name, reason: 'The file could not be read' }); continue; }
    if (!bytes || (!/\.zip$/i.test(f.name) && bytes.length > maxSize(f.name))) { out.failed.push({ file: f.name, reason: 'The file is too large' }); continue; }
    if (!/\.zip$/i.test(f.name)) { attempt(f.name, () => readOne(f.name, bytes)); continue; }
    let count = 0, total = 0; const found = new Set<string>();
    try {
      unzipSync(bytes, { filter: (e) => {
        if (isJunk(e.name)) return false;
        const file = baseName(e.name), refuse = (reason: string) => { out.failed.push({ file, reason }); return false; };
        if (!isPresetFile(e.name) || /\.zip$/i.test(e.name)) return refuse(new NotAPreset().message);
        if (++count > MAX_ENTRIES || e.originalSize > maxSize(e.name) || (total += e.originalSize) > MAX_UNPACKED) return refuse('The file is too large');
        found.add(e.name); return false;
      } });
    } catch { out.failed.push({ file: f.name, reason: 'The zip is damaged' }); }
    // unpacked one at a time, so a damaged file doesn't take the others with it
    for (const path of found) attempt(path, () => readOne(path, unzipSync(bytes, { filter: (e) => e.name === path })[path]));
  }
  return out;
}

const safe = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || 'Preset';

export function fileNames(presets: Preset[]): string[] {
  const taken = new Set<string>();
  return presets.map((p) => {
    const base = safe(p.name); let name = base;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
    taken.add(name.toLowerCase()); return `${name}.xmp`;
  });
}

export function exportZip(presets: Preset[]): Blob {
  const files: Record<string, Uint8Array> = {};
  for (const group of new Set(presets.map((p) => p.group))) {
    const list = presets.filter((p) => p.group === group);
    fileNames(list).forEach((name, i) => { files[`${safe(group)}/${name}`] = strToU8(writeXmp(list[i])); });
  }
  return new Blob([zipSync(files) as BlobPart], { type: 'application/zip' });
}
