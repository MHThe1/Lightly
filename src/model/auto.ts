import { clamp, type ScalarKey } from './settings';

/** Reads how the photo's tones are spread and suggests light settings that open it up. */
export function autoSettings({ data }: Pick<ImageData, 'data'>): Partial<Record<ScalarKey, number>> {
  const light: number[] = []; let color = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    light.push((r * 0.2126 + g * 0.7152 + b * 0.0722) / 255); color += (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  }
  light.sort((a, b) => a - b); color /= light.length;
  const at = (p: number) => light[Math.floor(p * (light.length - 1))], low = at(0.02), high = at(0.98), round = Math.round;
  return {
    exposure: round(clamp(Math.log2(0.47 / Math.max(at(0.5), 0.08)) * 0.85, -0.6, 0.9) * 20) / 20,
    contrast: round(clamp((0.75 - (high - low)) * 60, 6, 30)),
    highlights: -round(clamp((high - 0.72) * 130, 0, 45)) || 0,
    shadows: round(clamp((0.36 - at(0.2)) * 130, 0, 45)),
    whites: round(clamp((0.97 - high) * 90, 0, 40)),
    blacks: -round(clamp(low * 160, 0, 40)) || 0,
    vibrance: color < 0.01 ? 0 : round(clamp((0.34 - color) * 110, 6, 34)),
    clarity: 10,
  };
}
