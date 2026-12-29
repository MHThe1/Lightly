import { look } from './look';

export const MONO = [
  look('Silver', { contrast: 18, highlights: -18, shadows: 18, clarity: 18, sharpen: 20 }, { bw: {} }),
  look('Noir', { exposure: -0.35, contrast: 52, highlights: 6, shadows: -20, blacks: -26, clarity: 28, vignette: -38, grain: 22 }, { bw: { Blue: -45 } }),
  look('Soft Mono', { exposure: 0.3, contrast: -12, highlights: -18, shadows: 32, clarity: -16 }, { bw: {}, c: { all: [[0, 11], [64, 70], [128, 130], [192, 189], [255, 248]] } }),
  look('Graphite', { contrast: 10, highlights: -34, shadows: 8, texture: 20, grain: 30 }, { g: [[220, 8], 0, 0], bw: {}, c: { all: [[0, 8], [64, 69], [128, 129], [192, 190], [255, 250]] } }),
  look('Sepia', { contrast: 10, grain: 22, vignette: -18 }, { g: [[28, 22], [32, 18], [42, 18]], bw: {}, c: { all: [[0, 9], [64, 69], [128, 130], [192, 190], [255, 249]] } }),
  look('High Key', { exposure: 0.5, contrast: 12, highlights: -14, shadows: 34, whites: 12 }, { bw: {}, c: { all: [[0, 0], [64, 70], [128, 134], [192, 196], [255, 255]] } }),
  look('Ink', { exposure: -0.1, contrast: 60, highlights: -16, shadows: 10, whites: 14, blacks: -18, clarity: 24, texture: 12, sharpen: 20 }, { bw: { Blue: -30, Aqua: -20, Orange: 14, Yellow: 10 } }),
  look('Newsprint', { exposure: 0.1, contrast: 28, highlights: -22, shadows: 14, clarity: 20, grain: 58, grainSize: 40, grainRough: 70 }, { bw: { Red: 10 }, c: { all: [[0, 26], [64, 66], [128, 128], [192, 194], [255, 238]] } }),
  look('Platinum', { exposure: 0.2, contrast: 4, highlights: -36, shadows: 34, texture: 14, clarity: 8, grain: 10 }, { bw: { Orange: 12, Yellow: 16, Green: 14, Blue: -12 }, g: [[36, 8], 0, [44, 10]] }),
  look('Blue Tone', { contrast: 22, highlights: -24, shadows: 12, clarity: 14, vignette: -18, grain: 14 }, { bw: { Blue: 10 }, g: [[222, 28], [216, 14], [210, 8]] }),
];
