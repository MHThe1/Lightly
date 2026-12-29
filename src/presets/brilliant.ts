import { look } from './look';

export const BRILLIANT = [
  look('Brilliant', { exposure: 0.35, contrast: 12, highlights: -38, shadows: 46, whites: 18, blacks: -8, vibrance: 30, clarity: 14, dehaze: 12, sharpen: 10 }, { c: { all: [[0, 0], [64, 69], [128, 133], [192, 195], [255, 255]] } }),
  look('Daylight', { exposure: 0.45, contrast: 10, highlights: -30, shadows: 38, whites: 14, temp: 6, vibrance: 26, clarity: 8 }),
  look('Clear Sky', { contrast: 16, highlights: -45, shadows: 30, whites: 16, temp: -5, vibrance: 28, dehaze: 32, clarity: 14 }, { m: { Blue: [-6, 28, -16], Aqua: [8, 20, -10] } }),
  look('Crisp', { exposure: 0.15, contrast: 28, highlights: -25, shadows: 24, whites: 22, blacks: -22, vibrance: 16, texture: 28, clarity: 26, sharpen: 40 }),
  look('Lift', { exposure: 0.65, highlights: -48, shadows: 58, whites: 10, vibrance: 22, contrast: 8 }, { c: { all: [[0, 0], [64, 71], [128, 135], [192, 196], [255, 255]] } }),
  look('Vivid', { exposure: 0.2, contrast: 26, highlights: -30, shadows: 28, vibrance: 60, saturation: 8, clarity: 16, dehaze: 12 }),
  look('Radiant', { exposure: 0.45, contrast: 8, highlights: -42, shadows: 36, whites: 22, temp: 8, vibrance: 24, clarity: 6, dehaze: 6 }, { g: [0, 0, [44, 12]], c: { all: [[0, 0], [64, 66], [128, 138], [192, 203], [255, 255]] } }),
  look('Studio', { exposure: 0.35, contrast: 16, highlights: -20, shadows: 30, whites: 14, blacks: -8, vibrance: 12, saturation: -4, clarity: 8, texture: 10, sharpen: 25 }),
  look('Pop', { exposure: 0.25, contrast: 20, highlights: -34, shadows: 34, vibrance: 34, clarity: 12 }, { m: { Red: [0, 14, 4], Orange: [0, 8, 8], Blue: [-4, 18, -8], Green: [6, 10, 0] } }),
  look('Everyday', { exposure: 0.2, contrast: 8, highlights: -28, shadows: 26, whites: 8, blacks: -4, vibrance: 16, clarity: 6 }),
];
