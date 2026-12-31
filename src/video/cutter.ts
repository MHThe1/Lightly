import * as ort from 'onnxruntime-web/wasm';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { combine, grow, judge, refine, resize, tidy, type Mask, type Shape } from './mask';
import personModel from './models/person.onnx?url';
import subjectModel from './models/subject.onnx?url';

// Finds the subject of a photo, away from the screen. Everything it needs comes from Lightly's own address and runs here.
export interface Look { id: number; /** The photo squeezed to 320 by 320, to 256 by 256, and at the size of the mask. */ thing: Uint8ClampedArray; person: Uint8ClampedArray; photo: Uint8ClampedArray; w: number; h: number }
export type Seen = { id: number; mask: Mask; edge: Mask; shape: Shape } | { id: number; none: true } | { id: number; problem: string };

ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { wasm }; ort.env.logLevel = 'error';
const load = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for the cut-out model`); return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'] }); };
let models: Promise<[ort.InferenceSession, ort.InferenceSession]> | undefined;

async function run(s: ort.InferenceSession, px: Uint8ClampedArray, n: number, scale: (v: number, k: number) => number): Promise<Mask> {
  const x = new Float32Array(3 * n * n); for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) x[k * n * n + i] = scale(px[i * 4 + k], k);
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, n, n]) }); return out[s.outputNames[0]].data as Mask;
}
const MEAN = [0.485, 0.456, 0.406], SPREAD = [0.229, 0.224, 0.225];

self.onmessage = async ({ data: q }: MessageEvent<Look>) => {
  const reply = (a: Seen, move: Transferable[] = []) => (self as unknown as Worker).postMessage(a, move), { id, w, h } = q;
  try {
    const [things, people] = await (models ??= Promise.all([load(subjectModel), load(personModel)]));
    let top = 1; for (let i = 0; i < q.thing.length; i++) if (i % 4 < 3 && q.thing[i] > top) top = q.thing[i];
    const a = await run(things, q.thing, 320, (v, k) => (v / top - MEAN[k]) / SPREAD[k]), b = await run(people, q.person, 256, (v) => v / 255);
    const light = new Float32Array(w * h); for (let i = 0; i < w * h; i++) light[i] = (0.299 * q.photo[i * 4] + 0.587 * q.photo[i * 4 + 1] + 0.114 * q.photo[i * 4 + 2]) / 255;
    const mask = tidy(refine(light, combine(resize(a, 320, 320, w, h), resize(b, 256, 256, w, h)), w, h), w), shape = judge(mask, w, h);
    if (!shape) return reply({ id, none: true });
    const edge = grow(mask, w, h, Math.max(3, Math.round(Math.max(w, h) / 90))); reply({ id, mask, edge, shape }, [mask.buffer, edge.buffer]);
  } catch (e) { models = undefined; reply({ id, problem: String(e) }); }
};
