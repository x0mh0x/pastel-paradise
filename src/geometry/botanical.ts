import { Color, type BufferGeometry } from 'three';
import { smoothstep } from '../utilities/math';
import { createParametricSurfaceGeometry } from './parametric';

export interface BotanicalColors {
  base: string;
  tip: string;
  rim?: string;
}

export interface BotanicalSurfaceOptions {
  length: number;
  halfWidth: number;
  arch?: number;
  tipLift?: number;
  cup?: number;
  baseWidth?: number;
  profilePower?: number;
  uSegments?: number;
  vSegments?: number;
  colors?: BotanicalColors;
  /** Optional ruffled edge frequency/amount for petals or lettuce-like leaves. */
  ruffleFrequency?: number;
  ruffleAmount?: number;
}

/**
 * Reusable curved leaf/petal surface. Local +Z runs from root to tip, X spans
 * width, and Y controls cup/arch. UVs follow the parametric grid and optional
 * vertex colors bake a base-to-tip gradient with a brighter rim.
 */
export function createBotanicalSurfaceGeometry(options: BotanicalSurfaceOptions): BufferGeometry {
  const { length, halfWidth } = options;
  if (!(length > 0) || !(halfWidth > 0)) {
    throw new RangeError('Botanical surface length and halfWidth must be positive.');
  }
  const arch = options.arch ?? 0.32;
  const tipLift = options.tipLift ?? 0.14;
  const cup = options.cup ?? 0.62;
  const baseWidth = options.baseWidth ?? 0.06;
  const profilePower = options.profilePower ?? 0.72;
  const ruffleFrequency = options.ruffleFrequency ?? 0;
  const ruffleAmount = options.ruffleAmount ?? 0;
  const base = options.colors ? new Color(options.colors.base) : undefined;
  const tip = options.colors ? new Color(options.colors.tip) : undefined;
  const rim = options.colors?.rim ? new Color(options.colors.rim) : undefined;

  return createParametricSurfaceGeometry({
    uSegments: options.uSegments ?? 18,
    vSegments: options.vSegments ?? 10,
    vMin: -1,
    vMax: 1,
    position(u, v, target) {
      const sine = Math.max(0, Math.sin(Math.PI * u));
      let envelope = baseWidth + (1 - baseWidth) * sine ** profilePower;
      if (ruffleAmount !== 0 && ruffleFrequency > 0) {
        envelope *= 1 + ruffleAmount * Math.sin(u * Math.PI * ruffleFrequency) * Math.abs(v);
      }
      const cupped = 1 - cup * v * v;
      const x = v * halfWidth * envelope;
      const y = arch * sine * cupped + tipLift * u * u;
      const z = u * length;
      target.set(x, y, z);
    },
    color:
      base && tip
        ? (u, v, target) => {
            target.copy(base).lerp(tip, smoothstep(0.02, 0.95, u));
            if (rim) {
              const rimAmount = smoothstep(0.38, 1, Math.abs(v)) * Math.sin(Math.PI * u) * 0.22;
              target.lerp(rim, rimAmount);
            }
          }
        : undefined,
  });
}
