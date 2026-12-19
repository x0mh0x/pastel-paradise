import { clamp, smoothstep } from '../utilities/math';
import type {
  TerrainProfile,
  TerrainProfileId,
  TerrainProfileInput,
  TerrainProfileOptions,
} from './types';

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Reusable elevation profiles. Each profile is a pure function of deterministic
 * noise samples and normalized spatial input, so regions can be composed or
 * evaluated independently by future world generators.
 */
export const TERRAIN_PROFILES: Readonly<Record<TerrainProfileId, TerrainProfile>> = Object.freeze({
  flatUndulating: {
    id: 'flatUndulating',
    label: 'Flat & gently undulating',
    description: 'Settled land for villages and accessible central spaces.',
    evaluate(input: TerrainProfileInput, options: TerrainProfileOptions = {}): number {
      const base = finite(options.baseHeight ?? 1.2, 1.2);
      const amplitude = finite(options.amplitude ?? 0.3, 0.3);
      const broad = (clamp(input.noise, 0, 1) - 0.5) * 1.15;
      const fine = (clamp(input.detail, 0, 1) - 0.5) * 0.28;
      return base + amplitude * (broad + fine);
    },
  },

  rollingHills: {
    id: 'rollingHills',
    label: 'Rolling hills',
    description: 'Soft overlapping hills and open meadows with broad rounded crests.',
    evaluate(input: TerrainProfileInput, options: TerrainProfileOptions = {}): number {
      const base = finite(options.baseHeight ?? 1.8, 1.8);
      const amplitude = finite(options.amplitude ?? 2.8, 2.8);
      const swell = 0.5 + 0.5 * Math.sin(input.x * 0.085 + input.z * 0.032 + input.noise * 2.1);
      const hill = clamp(input.noise, 0, 1) * 0.78 + clamp(input.detail, 0, 1) * 0.12 + swell * 0.1;
      return base + amplitude * clamp(hill, 0, 1);
    },
  },

  mountainous: {
    id: 'mountainous',
    label: 'Mountainous',
    description: 'Ridged highland terrain with pronounced summits and steep shoulders.',
    evaluate(input: TerrainProfileInput, options: TerrainProfileOptions = {}): number {
      const base = finite(options.baseHeight ?? 3.2, 3.2);
      const amplitude = finite(options.amplitude ?? 10, 10);
      const ridge = clamp(input.ridge, 0, 1);
      const noise = clamp(input.noise, 0, 1);
      const combined = ridge * 0.68 + noise * 0.32;
      return base + amplitude * Math.pow(combined, 1.32);
    },
  },

  coastalSlope: {
    id: 'coastalSlope',
    label: 'Coastal slope',
    description: 'Low sheltered shoreline rising gradually toward the island interior.',
    evaluate(input: TerrainProfileInput, options: TerrainProfileOptions = {}): number {
      const base = finite(options.baseHeight ?? 0.25, 0.25);
      const slope = finite(options.slope ?? 1.6, 1.6);
      const amplitude = finite(options.amplitude ?? 0.4, 0.4);
      const rise = slope * clamp(input.distance, 0, 1);
      const undulation = (clamp(input.noise, 0, 1) - 0.5) * 2 * amplitude;
      return base + rise + undulation;
    },
  },

  raisedPlateau: {
    id: 'raisedPlateau',
    label: 'Raised plateau',
    description: 'Broad elevated tableland with a soft rim and a calm, gently varied crown.',
    evaluate(input: TerrainProfileInput, options: TerrainProfileOptions = {}): number {
      const base = finite(options.baseHeight ?? 2.8, 2.8);
      const height = finite(options.height ?? 4, 4);
      const innerRadius = clamp(options.innerRadius ?? 0.58, 0.1, 0.9);
      const amplitude = finite(options.amplitude ?? 0.22, 0.22);
      const distance = clamp(input.distance, 0, 1.25);
      const crown = 1 - smoothstep(innerRadius, 1.02, distance);
      const rim = Math.exp(-Math.pow((distance - 0.83) / 0.12, 2)) * height * 0.06;
      const detail = (clamp(input.detail, 0, 1) - 0.5) * 2 * amplitude;
      return base + height * crown + rim + detail * (0.35 + 0.65 * crown);
    },
  },
});

export const TERRAIN_PROFILE_LIST: readonly TerrainProfile[] = Object.freeze(
  Object.values(TERRAIN_PROFILES),
);
