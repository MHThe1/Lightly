import { look } from './look';

export const GOLDEN = [
  look('Golden Hour', { exposure: 0.2, contrast: 12, highlights: -26, shadows: 26, temp: 26, vibrance: 18, clarity: -4 }, { g: [[18, 16], [36, 16], [44, 32]] }),
  look('Honey', { exposure: 0.25, contrast: 6, highlights: -24, shadows: 28, temp: 30, tint: 4, saturation: -6 }, { g: [[30, 20], [40, 18], [48, 26]], c: { all: [[0, 6], [64, 67], [128, 129], [192, 191], [255, 251]] } }),
  look('Sunset', { contrast: 20, highlights: -36, shadows: 14, temp: 18, tint: 14, vibrance: 28, dehaze: 10 }, { g: [[285, 28], [350, 16], [28, 40]] }),
  look('Amber', { exposure: -0.2, contrast: 22, highlights: -28, temp: 28, saturation: -10, clarity: 10, vignette: -24 }, { g: [[14, 24], 0, [36, 34]], m: { Blue: [0, -50, -10], Green: [-30, -20, -8] } }),
  look('Terracotta', { contrast: 14, highlights: -20, shadows: 16, temp: 16, tint: 8, saturation: -14, grain: 12 }, { g: [[8, 26], [18, 16], [30, 16]], m: { Orange: [-16, 10, -6], Yellow: [-28, -10, 0], Green: [-50, -34, 0] }, c: { all: [[0, 7], [64, 68], [128, 129], [192, 190], [255, 251]] } }),
  look('Late August', { exposure: 0.3, contrast: -4, highlights: -28, shadows: 32, temp: 20, grain: 18, clarity: -10 }, { g: [[210, 10], 0, [46, 34]], c: { all: [[0, 9], [64, 69], [128, 130], [192, 190], [255, 249]] } }),
  look('Dune', { exposure: 0.2, contrast: 10, highlights: -30, shadows: 18, temp: 18, saturation: -22, clarity: 10, grain: 10 }, { g: [[28, 18], [34, 14], [42, 22]], m: { Blue: [-10, -46, 8], Green: [-40, -40, 4], Orange: [2, 0, 6] } }),
  look('Candlelight', { exposure: -0.25, contrast: 16, highlights: -24, shadows: 10, temp: 32, tint: 6, saturation: -6, clarity: -4, vignette: -34 }, { g: [[12, 26], [28, 12], [40, 30]] }),
  look('Maple', { contrast: 18, highlights: -28, shadows: 18, temp: 14, vibrance: 14, clarity: 12 }, { g: [[16, 16], 0, [36, 18]], m: { Red: [4, 16, -4], Orange: [-14, 22, -2], Yellow: [-30, 14, 0], Green: [-54, 0, -6] } }),
  look('First Light', { exposure: 0.35, contrast: -2, highlights: -34, shadows: 30, temp: 12, tint: 6, vibrance: 10, clarity: -8 }, { g: [[255, 18], [340, 8], [38, 28]], c: { all: [[0, 14], [64, 68], [128, 134], [192, 198], [255, 250]] } }),
];
