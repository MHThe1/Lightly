import { look } from './look';

export const LUXE = [
  look('Old Money', { exposure: 0.1, contrast: 14, highlights: -34, shadows: 14, temp: 8, saturation: -22, clarity: 8, vignette: -12, grain: 10 }, { g: [[42, 18], [36, 8], [44, 22]], m: { Red: [0, 6, -10], Green: [-16, -34, -22], Blue: [-14, -44, -10] }, c: { all: [[0, 10], [64, 62], [128, 128], [192, 194], [255, 248]] } }),
  look('Sunkissed', { exposure: 0.25, contrast: 10, highlights: -36, shadows: 24, temp: 16, vibrance: 16, clarity: -4 }, { g: [[24, 12], [28, 10], [40, 28]], m: { Orange: [-4, 14, 12], Green: [-28, -36, -4], Blue: [-20, -20, 6] } }),
  look('Clean Skin', { exposure: 0.4, contrast: 6, highlights: -30, shadows: 30, whites: 10, saturation: -6, clarity: -8 }, { m: { Red: [6, -10, 8], Orange: [2, -8, 20], Yellow: [-6, -46, 16], Green: [0, -40, 6], Blue: [0, -20, 10] } }),
  look('Espresso', { exposure: -0.15, contrast: 20, highlights: -36, shadows: 6, temp: 12, saturation: -20, clarity: 12, vignette: -24 }, { g: [[22, 30], [26, 14], [36, 22]], m: { Green: [-40, -60, -20], Aqua: [0, -60, -10], Blue: [0, -70, -20] } }),
  look('Santorini', { exposure: 0.3, contrast: 16, highlights: -40, shadows: 30, whites: 16, temp: -4, vibrance: 14, clarity: 10, dehaze: 10 }, { m: { Orange: [0, -4, 10], Yellow: [-6, -40, 14], Green: [0, -30, 0], Aqua: [20, 10, -6], Blue: [-6, 14, -10] } }),
  look('Bali', { exposure: 0.15, contrast: 16, highlights: -36, shadows: 26, temp: 12, vibrance: 18, clarity: 8 }, { g: [[176, 24], 0, [36, 26]], m: { Orange: [-4, 14, 10], Yellow: [-16, -10, 8], Green: [24, -26, -16], Aqua: [-6, 12, 0], Blue: [-30, 10, -4] } }),
  look('Paris', { exposure: 0.15, contrast: 4, highlights: -32, shadows: 22, temp: -4, saturation: -22, grain: 12 }, { g: [[214, 14], [20, 6], [34, 18]], c: { all: [[0, 18], [64, 66], [128, 130], [192, 194], [255, 246]] } }),
  look('Champagne', { exposure: 0.35, contrast: 2, highlights: -38, shadows: 26, temp: 10, saturation: -20, clarity: -6 }, { g: [[36, 12], [34, 10], [46, 30]], m: { Orange: [0, 4, 10], Green: [-30, -46, 6], Blue: [-10, -50, 8] } }),
  look('Editorial', { contrast: 32, highlights: -28, shadows: 16, whites: 12, blacks: -10, saturation: -18, clarity: 14, texture: 8, sharpen: 25 }, { g: [[218, 12], 0, [38, 8]], m: { Red: [0, 14, -6], Orange: [0, -6, 10], Green: [10, -40, -18] } }),
  look('Blue Hour', { exposure: 0.05, contrast: 16, highlights: -34, shadows: 18, temp: -18, vibrance: 10, clarity: 6 }, { g: [[228, 36], [250, 10], [28, 30]], m: { Orange: [0, 24, 10], Green: [40, -30, -10] } }),
];
