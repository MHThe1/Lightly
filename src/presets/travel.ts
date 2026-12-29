import { look } from './look';

export const TRAVEL = [
  look('Coast', { exposure: 0.3, contrast: 10, highlights: -34, shadows: 28, temp: -4, vibrance: 28, dehaze: 14 }, { m: { Blue: [-20, 14, 8], Aqua: [4, 24, 10], Orange: [0, 6, 10] } }),
  look('Alpine', { contrast: 20, highlights: -40, shadows: 22, temp: -10, vibrance: 14, clarity: 28, dehaze: 24, texture: 16 }),
  look('Meadow', { exposure: 0.25, contrast: 8, highlights: -28, shadows: 30, temp: 8, vibrance: 28 }, { m: { Green: [-12, 16, 14], Yellow: [10, 14, 8] } }),
  look('Tropics', { exposure: 0.25, contrast: 18, highlights: -30, shadows: 24, vibrance: 46, dehaze: 10 }, { g: [[180, 14], 0, [40, 14]], m: { Aqua: [-8, 34, 10], Green: [14, 14, -6] } }),
  look('Island', { exposure: 0.3, contrast: 8, highlights: -34, shadows: 32, whites: 8, saturation: -8, clarity: 6 }, { m: { Blue: [-8, 34, -6], Aqua: [10, 20, 0], Yellow: [0, -40, 14], Orange: [0, -14, 12] } }),
  look('Autumn', { contrast: 16, highlights: -30, shadows: 16, temp: 12, clarity: 10 }, { g: [[20, 12], 0, [38, 14]], m: { Green: [-70, 6, -4], Yellow: [-36, 16, -4], Orange: [-10, 20, 0] }, c: { all: [[0, 3], [64, 66], [128, 129], [192, 191], [255, 253]] } }),
  look('Old Town', { exposure: 0.15, contrast: 16, highlights: -34, shadows: 26, temp: 10, saturation: -8, clarity: 18, texture: 14 }, { g: [[30, 12], 0, [42, 14]], m: { Blue: [-12, 4, -10], Orange: [-4, 10, 4], Green: [-14, -20, -4] } }),
  look('Blue Lagoon', { exposure: 0.25, contrast: 12, highlights: -30, shadows: 24, temp: -8, vibrance: 28, dehaze: 10 }, { g: [[190, 12], 0, 0], m: { Aqua: [-4, 30, 8], Blue: [-24, 20, 4], Green: [16, 0, 0], Orange: [0, 6, 8] } }),
  look('Safari', { exposure: 0.1, contrast: 20, highlights: -32, shadows: 14, temp: 16, saturation: -12, clarity: 20, texture: 12, dehaze: 8 }, { g: [[34, 14], 0, [44, 18]], m: { Green: [-44, -30, -6], Yellow: [-10, 4, 4], Blue: [-8, -26, -6] } }),
  look('Snowfall', { exposure: 0.4, contrast: 14, highlights: -24, shadows: 24, whites: 14, temp: -12, saturation: -14, clarity: 12, texture: 8 }, { g: [[212, 16], 0, [205, 6]] }),
];
