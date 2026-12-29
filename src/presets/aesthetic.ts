import { look } from './look';

export const AESTHETIC = [
  look('Soft Cream', { exposure: 0.4, contrast: -14, highlights: -22, shadows: 34, temp: 14, saturation: -14, clarity: -14, grain: 10 }, { g: [[30, 14], [38, 10], [44, 20]], c: { all: [[0, 13], [64, 71], [128, 130], [192, 189], [255, 247]] } }),
  look('Blush', { exposure: 0.35, contrast: -8, highlights: -18, shadows: 26, tint: 12, saturation: -8, clarity: -10 }, { g: [[330, 18], [345, 12], [18, 20]], m: { Green: [0, -40, 8], Blue: [14, -28, 8] }, c: { all: [[0, 10], [64, 70], [128, 130], [192, 190], [255, 249]] } }),
  look('Haze', { exposure: 0.3, contrast: -20, shadows: 24, temp: 8, saturation: -12, clarity: -24, dehaze: -24 }, { g: [[260, 14], 0, [36, 22]], c: { all: [[0, 14], [64, 72], [128, 130], [192, 189], [255, 246]] } }),
  look('Dusty Rose', { contrast: 6, highlights: -26, shadows: 18, tint: 10, saturation: -22, grain: 16 }, { g: [[300, 20], [350, 14], [25, 14]], m: { Green: [-30, -45, 0], Yellow: [-20, -20, 6] }, c: { all: [[0, 11], [64, 70], [128, 130], [192, 189], [255, 248]] } }),
  look('Matcha', { exposure: 0.25, contrast: -6, highlights: -20, shadows: 28, temp: 4, tint: -10, saturation: -20 }, { g: [[110, 16], 0, [64, 20]], m: { Green: [-14, -14, 16], Yellow: [18, -20, 8] }, c: { all: [[0, 10], [64, 70], [128, 130], [192, 189], [255, 248]] } }),
  look('Lilac', { exposure: 0.3, contrast: -10, highlights: -18, shadows: 30, temp: -8, tint: 12, saturation: -16, clarity: -12 }, { g: [[265, 26], [285, 12], [320, 14]], c: { all: [[0, 11], [64, 70], [128, 130], [192, 189], [255, 248]] } }),
  look('Peach', { exposure: 0.35, contrast: -6, highlights: -24, shadows: 28, temp: 10, tint: 8, saturation: -10, clarity: -10 }, { g: [[340, 10], [20, 12], [28, 24]], m: { Orange: [-6, 6, 12], Green: [-20, -40, 6], Blue: [-10, -30, 10] }, c: { all: [[0, 20], [64, 72], [128, 136], [192, 196], [255, 246]] } }),
  look('Cloud', { exposure: 0.45, contrast: -18, highlights: -16, shadows: 36, temp: -6, saturation: -24, clarity: -18 }, { g: [[215, 14], 0, [205, 8]], c: { all: [[0, 30], [64, 80], [128, 142], [192, 202], [255, 250]] } }),
  look('Vanilla', { exposure: 0.4, contrast: -4, highlights: -30, shadows: 24, temp: 12, saturation: -18, clarity: -6, grain: 8 }, { g: [[38, 10], 0, [50, 24]], m: { Yellow: [-8, -20, 12], Green: [-24, -36, 8] }, c: { all: [[0, 14], [64, 66], [128, 134], [192, 200], [255, 250]] } }),
  look('Rosewater', { exposure: 0.25, contrast: 4, highlights: -28, shadows: 22, temp: -4, tint: 16, saturation: -14 }, { g: [[320, 22], [335, 10], [350, 16]], m: { Red: [-8, 4, 8], Green: [0, -50, 0], Yellow: [-16, -30, 6] }, c: { all: [[0, 24], [64, 70], [128, 130], [192, 194], [255, 246]] } }),
];
