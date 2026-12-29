import { look } from './look';

export const DARK = [
  look('Midnight', { exposure: -0.65, contrast: 26, highlights: -34, shadows: -10, blacks: -18, temp: -18, saturation: -20, clarity: 16, vignette: -34, grain: 10 }, { g: [[222, 34], [214, 14], [205, 8]] }),
  look('Obsidian', { exposure: -0.55, contrast: 36, highlights: -20, shadows: -22, blacks: -30, saturation: -46, clarity: 28, texture: 14, vignette: -40 }),
  look('Moody Forest', { exposure: -0.5, contrast: 18, highlights: -42, shadows: 6, temp: 4, saturation: -14, clarity: 14, vignette: -30 }, { g: [[168, 22], 0, [40, 14]], m: { Green: [22, -44, -36], Yellow: [24, -36, -22], Blue: [-18, -34, -14] }, c: { all: [[0, 5], [64, 67], [128, 129], [192, 191], [255, 252]] } }),
  look('Ember', { exposure: -0.5, contrast: 30, highlights: -26, shadows: -8, blacks: -16, temp: 16, saturation: -8, clarity: 14, vignette: -38 }, { g: [[12, 18], 0, [30, 30]], m: { Blue: [0, -60, -30], Aqua: [0, -60, -20], Orange: [-6, 24, 4] } }),
  look('Deep Teal', { exposure: -0.4, contrast: 24, highlights: -36, shadows: -4, saturation: -18, clarity: 12, vignette: -28 }, { g: [[186, 40], [190, 10], [34, 12]], c: { all: [[0, 4], [64, 66], [128, 129], [192, 191], [255, 253]] } }),
  look('Low Key', { exposure: -0.95, contrast: 32, highlights: 18, shadows: -26, whites: 26, blacks: -20, saturation: -14, clarity: 18, vignette: -52, grain: 12 }),
  look('Raven', { exposure: -0.5, contrast: 30, highlights: -40, shadows: -6, blacks: -14, temp: -8, saturation: -34, clarity: 22, vignette: -32 }, { g: [[228, 24], [220, 8], 0], c: { all: [[0, 10], [64, 52], [128, 122], [192, 192], [255, 248]] } }),
  look('Storm', { exposure: -0.35, contrast: 22, highlights: -56, shadows: 8, temp: -10, saturation: -30, clarity: 34, dehaze: 24, texture: 14, vignette: -26 }, { g: [[205, 20], 0, [200, 10]] }),
  look('Velvet', { exposure: -0.45, contrast: 20, highlights: -30, shadows: -4, tint: 8, saturation: -12, clarity: 6, vignette: -36 }, { g: [[300, 26], [330, 10], [20, 14]], m: { Green: [0, -50, -20], Red: [-4, 14, -4] }, c: { all: [[0, 14], [64, 54], [128, 120], [192, 188], [255, 244]] } }),
  look('After Hours', { exposure: -0.55, contrast: 24, highlights: -12, shadows: 4, whites: 16, blacks: -10, temp: -6, vibrance: 12, clarity: 10, vignette: -40, grain: 18 }, { g: [[245, 30], 0, [38, 22]], m: { Orange: [-4, 16, 6], Yellow: [-10, 12, 4], Green: [20, -40, -20] } }),
];
