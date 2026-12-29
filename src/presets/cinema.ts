import { look } from './look';

export const CINEMA = [
  look('Teal & Amber', { contrast: 22, highlights: -28, shadows: 10, saturation: -8, clarity: 12, vignette: -20 }, { g: [[190, 44], 0, [32, 36]], m: { Green: [24, -30, -10], Yellow: [-14, 0, 0] } }),
  look('Night Drive', { exposure: -0.25, contrast: 26, shadows: 8, temp: -14, vibrance: 18, clarity: 8, dehaze: 8, vignette: -28, grain: 14 }, { g: [[238, 42], [280, 12], [340, 20]] }),
  look('Desert', { exposure: 0.1, contrast: 18, highlights: -34, shadows: 14, temp: 22, saturation: -20, clarity: 16 }, { g: [[24, 20], [34, 14], [40, 22]], m: { Blue: [-22, -40, 0], Green: [-36, -40, 0] }, c: { all: [[0, 4], [64, 66], [128, 129], [192, 191], [255, 253]] } }),
  look('Nordic', { contrast: 12, highlights: -30, shadows: 16, temp: -20, saturation: -36, clarity: 14 }, { g: [[208, 24], 0, [200, 8]], c: { all: [[0, 6], [64, 67], [128, 129], [192, 191], [255, 251]] } }),
  look('Neon', { exposure: -0.15, contrast: 28, vibrance: 40, saturation: 10, clarity: 10, dehaze: 14, vignette: -22 }, { g: [[260, 46], [310, 14], [182, 26]] }),
  look('Bleach', { exposure: 0.15, contrast: 46, highlights: -10, saturation: -56, clarity: 30, texture: 14, sharpen: 20, grain: 20 }),
  look('Thriller', { exposure: -0.2, contrast: 26, highlights: -34, shadows: 4, temp: -4, tint: -14, saturation: -26, clarity: 18, vignette: -28, grain: 10 }, { g: [[160, 26], [150, 8], [70, 12]] }),
  look('Romance', { exposure: 0.15, contrast: 6, highlights: -30, shadows: 20, temp: 14, tint: 6, saturation: -8, clarity: -10, vignette: -14 }, { g: [[320, 18], [20, 10], [36, 28]], c: { all: [[0, 16], [64, 66], [128, 130], [192, 196], [255, 246]] } }),
  look('Blockbuster', { contrast: 30, highlights: -36, shadows: 16, vibrance: 16, clarity: 20, dehaze: 10, texture: 10, vignette: -22 }, { g: [[205, 40], [200, 8], [30, 30]], m: { Orange: [-4, 12, 4], Green: [30, -24, -10], Blue: [-14, 10, -8] } }),
  look('Arthouse', { exposure: -0.05, contrast: 10, highlights: -26, shadows: 14, saturation: -30, grain: 26 }, { g: [[80, 18], 0, [54, 18]], m: { Green: [-20, -10, -6], Red: [0, 20, -6], Blue: [-20, -40, 0] }, c: { all: [[0, 18], [64, 62], [128, 126], [192, 194], [255, 242]] } }),
];
