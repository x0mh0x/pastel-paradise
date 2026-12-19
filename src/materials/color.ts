import { Color, type ColorRepresentation } from 'three';
import { clamp } from '../utilities/math';

/** Mixes two authored sRGB colors and returns a CSS hex string. */
export function mixHex(from: ColorRepresentation, to: ColorRepresentation, amount: number): string {
  const color = new Color(from).lerp(new Color(to), clamp(amount, 0, 1));
  return `#${color.getHexString()}`;
}

/** Lightens toward white (positive) or deepens toward a tinted shadow (negative). */
export function shadeHex(
  color: ColorRepresentation,
  amount: number,
  shadowTint: ColorRepresentation = '#5a3d73',
): string {
  const target = amount >= 0 ? '#ffffff' : shadowTint;
  return mixHex(color, target, Math.abs(amount));
}
