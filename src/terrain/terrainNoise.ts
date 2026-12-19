import { clamp } from '../utilities/math';

function fade(value: number): number {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function latticeHash(ix: number, iz: number, seed: number): number {
  let hash = Math.imul(ix, 374_761_393) ^ Math.imul(iz, 668_265_263) ^ Math.imul(seed, 1_442_695_049);
  hash = Math.imul(hash ^ (hash >>> 13), 1_274_126_177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4_294_967_295;
}

/** Fast deterministic 2D value noise in [0, 1] for dense terrain sampling. */
export function terrainValueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const c00 = latticeHash(ix, iz, seed);
  const c10 = latticeHash(ix + 1, iz, seed);
  const c01 = latticeHash(ix, iz + 1, seed);
  const c11 = latticeHash(ix + 1, iz + 1, seed);
  const top = c00 + (c10 - c00) * fx;
  const bottom = c01 + (c11 - c01) * fx;
  return top + (bottom - top) * fz;
}

export interface TerrainNoiseOptions {
  readonly octaves?: number;
  readonly gain?: number;
  readonly lacunarity?: number;
  readonly seed?: number;
}

/** Deterministic fractal value noise normalized to [0, 1]. */
export function terrainFractalNoise2D(
  x: number,
  z: number,
  options: TerrainNoiseOptions = {},
): number {
  const octaves = options.octaves ?? 4;
  const gain = options.gain ?? 0.5;
  const lacunarity = options.lacunarity ?? 2;
  const seed = options.seed ?? 0;
  let frequency = 1;
  let amplitude = 1;
  let sum = 0;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += terrainValueNoise2D(x * frequency, z * frequency, seed + octave * 1013) * amplitude;
    total += amplitude;
    frequency *= lacunarity;
    amplitude *= gain;
  }
  return total > 0 ? clamp(sum / total, 0, 1) : 0;
}
