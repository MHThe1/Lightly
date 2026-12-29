// Just enough EXIF to carry the capture date from the original to the saved copy.
const DATE = /^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/;

export function readDate(b: Uint8Array): string | undefined {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (v.getUint16(0) !== 0xffd8) return undefined;
    for (let at = 2; at + 4 < b.length && b[at] === 0xff && b[at + 1] !== 0xda; at += 2 + v.getUint16(at + 2)) {
      if (b[at + 1] !== 0xe1 || v.getUint32(at + 4) !== 0x45786966) continue;
      const tiff = at + 10, little = v.getUint16(tiff) === 0x4949;
      const find = (ifd: number, tag: number) => {
        for (let i = 0, n = v.getUint16(ifd, little); i < n; i++) if (v.getUint16(ifd + 2 + i * 12, little) === tag) return ifd + 2 + i * 12;
        return 0;
      };
      const exif = find(tiff + v.getUint32(tiff + 4, little), 0x8769); if (!exif) return undefined;
      const entry = find(tiff + v.getUint32(exif + 8, little), 0x9003); if (!entry) return undefined;
      const from = tiff + v.getUint32(entry + 8, little), text = String.fromCharCode(...b.subarray(from, from + 19));
      return DATE.test(text) ? text : undefined;
    }
  } catch { /* a damaged header only costs us the date */ }
  return undefined;
}

export function withDate(jpeg: Uint8Array, date: string): Uint8Array<ArrayBuffer> {
  const head = [0xff, 0xe1, 0, 72, ...'Exif\0\0MM'].map((c) => (typeof c === 'string' ? c.charCodeAt(0) : c));
  const ifd = (tag: number, type: number, count: number, value: number) => [0, 1, tag >> 8, tag & 255, 0, type, 0, 0, 0, count, 0, 0, 0, value, 0, 0, 0, 0];
  const block = [...head, 0, 42, 0, 0, 0, 8, ...ifd(0x8769, 4, 1, 26), ...ifd(0x9003, 2, 20, 44), ...[...date].map((c) => c.charCodeAt(0)), 0];
  const app0 = jpeg[2] === 0xff && jpeg[3] === 0xe0 ? 4 + (jpeg[4] << 8) + jpeg[5] : 2;
  const out = new Uint8Array(jpeg.length + block.length);
  out.set(jpeg.subarray(0, app0)); out.set(block, app0); out.set(jpeg.subarray(app0), app0 + block.length);
  return out;
}
