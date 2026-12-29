import { look } from './look';

export const FILM = [
  look('Warm 400', { exposure: 0.2, contrast: 12, highlights: -20, shadows: 16, temp: 12, saturation: -6, grain: 26 }, { g: [[150, 10], 0, [42, 22]], m: { Green: [-18, -20, 0], Blue: [-14, -14, 0] }, c: { all: [[0, 12], [64, 61], [128, 129], [192, 198], [255, 246]] } }),
  look('Cool 800', { contrast: 14, highlights: -16, shadows: 14, temp: -12, tint: -6, saturation: -10, grain: 38 }, { g: [[200, 22], 0, [170, 8]], c: { all: [[0, 7], [64, 68], [128, 129], [192, 190], [255, 250]], b: [[0, 13], [64, 69], [128, 128], [192, 187], [255, 245]] } }),
  look('Faded Print', { exposure: 0.2, contrast: -16, saturation: -26, temp: 8, grain: 24 }, { g: [[215, 20], 0, [48, 24]], c: { all: [[0, 21], [64, 76], [128, 132], [192, 187], [255, 241]], r: [[0, 10], [64, 64], [128, 128], [192, 197], [255, 255]], b: [[0, 20], [64, 72], [128, 128], [192, 182], [255, 235]] } }),
  look('Expired', { exposure: 0.15, contrast: 8, saturation: -8, tint: 10, grain: 46, vignette: -18 }, { g: [[285, 30], 0, [58, 30]], c: { all: [[0, 13], [64, 72], [128, 130], [192, 189], [255, 246]], g: [[0, 0], [64, 54], [128, 123], [192, 197], [255, 255]] } }),
  look('Slide', { contrast: 32, highlights: -18, shadows: 8, blacks: -14, vibrance: 30, saturation: 6, clarity: 8, grain: 14, vignette: -14 }, { m: { Red: [0, 18, -6], Blue: [0, 24, -16] } }),
  look('Disposable', { exposure: 0.35, contrast: 24, highlights: 12, temp: 10, tint: -4, saturation: 6, grain: 50, vignette: -36, clarity: -6 }, { g: [[165, 18], 0, [44, 14]], c: { all: [[0, 6], [64, 69], [128, 131], [192, 192], [255, 251]] } }),
  look('Soft 160', { exposure: 0.3, contrast: -4, highlights: -26, shadows: 24, temp: 6, saturation: -10, grain: 14, clarity: -4 }, { g: [[190, 8], 0, [36, 12]], m: { Orange: [-4, -4, 10], Green: [10, -18, 6], Blue: [-10, -12, 6] }, c: { all: [[0, 12], [64, 64], [128, 134], [192, 200], [255, 248]] } }),
  look('Tungsten', { contrast: 16, highlights: -20, shadows: 10, temp: -22, saturation: -4, grain: 28, clarity: 4 }, { g: [[215, 24], 0, [30, 26]], c: { all: [[0, 12], [64, 58], [128, 128], [192, 198], [255, 248]] } }),
  look('Cross Process', { exposure: 0.1, contrast: 24, highlights: -10, saturation: 6, grain: 20 }, { g: [[200, 16], 0, [62, 20]], c: { r: [[0, 0], [64, 46], [128, 134], [192, 214], [255, 255]], g: [[0, 0], [64, 58], [128, 134], [192, 204], [255, 250]], b: [[0, 38], [128, 126], [255, 212]] } }),
  look('Summer Roll', { exposure: 0.35, contrast: 6, highlights: -24, shadows: 20, temp: 16, vibrance: 12, grain: 22, vignette: -10 }, { g: [[170, 12], 0, [46, 22]], m: { Blue: [-22, -6, 6], Aqua: [-6, 10, 6], Green: [-16, -10, 8] }, c: { all: [[0, 18], [64, 68], [128, 134], [192, 200], [255, 248]] } }),
];
