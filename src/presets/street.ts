import { look } from './look';

export const STREET = [
  look('Wet Asphalt', { exposure: -0.15, contrast: 28, highlights: -40, shadows: 10, blacks: -8, saturation: -14, clarity: 22, dehaze: 10, texture: 12, vignette: -28 }, { g: [[192, 44], [196, 10], [28, 20]], m: { Green: [30, -50, -20], Yellow: [-14, -10, 0], Blue: [-20, -10, -14] } }),
  look('Sodium', { exposure: -0.15, contrast: 24, highlights: -32, shadows: 4, temp: 18, saturation: -6, clarity: 14, vignette: -30 }, { g: [[210, 30], [28, 12], [32, 42]], m: { Blue: [-10, -40, -16], Green: [-30, -40, -10], Yellow: [-20, 16, 0] } }),
  look('Cold Garage', { exposure: -0.1, contrast: 28, highlights: -36, shadows: 10, temp: -20, saturation: -30, clarity: 26, texture: 16, vignette: -26 }, { g: [[214, 34], [208, 12], [196, 12]], m: { Orange: [0, -16, 0] } }),
  look('Tail Light', { exposure: -0.3, contrast: 30, highlights: -24, shadows: 0, blacks: -10, saturation: -16, clarity: 18, vignette: -36 }, { g: [[355, 30], 0, [10, 14]], m: { Red: [0, 60, 10], Orange: [-30, 10, 0], Yellow: [-40, -40, 0], Green: [0, -80, -20], Aqua: [0, -70, -10], Blue: [0, -70, -20] } }),
  look('Drift Smoke', { exposure: 0.05, contrast: 8, highlights: -30, shadows: 20, saturation: -32, clarity: 12, dehaze: -12, vignette: -18, grain: 22 }, { g: [[200, 24], 0, [36, 20]], c: { all: [[0, 20], [64, 62], [128, 126], [192, 194], [255, 244]] } }),
  look('Gloss Black', { exposure: -0.05, contrast: 38, highlights: 6, shadows: -8, whites: 20, blacks: -18, saturation: -28, clarity: 30, texture: 18, sharpen: 30, vignette: -30 }, { g: [[220, 16], 0, 0] }),
  look('Only Red', { contrast: 24, highlights: -26, shadows: 10, clarity: 20, texture: 10, vignette: -24 }, { m: { Red: [0, 34, 4], Orange: [-14, -50, 0], Yellow: [0, -88, 0], Green: [0, -95, -6], Aqua: [0, -92, 0], Blue: [0, -92, -8], Purple: [0, -86, 0], Magenta: [20, -30, 0] } }),
  look('Tokyo', { exposure: -0.05, contrast: 24, highlights: -20, shadows: 8, temp: -10, tint: 14, vibrance: 28, clarity: 10, dehaze: 10, vignette: -26 }, { g: [[285, 44], [310, 14], [188, 30]], m: { Blue: [20, 16, 0], Green: [50, -20, -10], Yellow: [-40, 0, 0] } }),
  look('Dust Track', { exposure: 0.1, contrast: 20, highlights: -36, shadows: 12, temp: 18, saturation: -16, clarity: 24, dehaze: 8, vignette: -22, grain: 14 }, { g: [[18, 26], [30, 14], [42, 32]], m: { Blue: [-26, -30, -6], Green: [-40, -40, -8] } }),
  look('Showroom', { exposure: 0.2, contrast: 26, highlights: -38, shadows: 28, whites: 18, blacks: -12, vibrance: 26, clarity: 22, dehaze: 12, texture: 16, sharpen: 35 }),
];
