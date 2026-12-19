import { clamp } from './math';

function fract(value: number): number {
  return value - Math.floor(value);
}

function hash3(x: number, y: number, z: number, seed: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453123);
}

function fade(value: number): number {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

/** Deterministic trilinear value noise in [0, 1]. */
export function valueNoise3D(x: number, y: number, z: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;
  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

export function valueNoise2D(x: number, y: number, seed = 0): number {
  return valueNoise3D(x, y, 0.37, seed);
}

export interface FractalNoiseOptions {
  octaves?: number;
  lacunarity?: number;
  gain?: number;
  seed?: number;
}

/** Fractal value noise normalized to [0, 1]. */
export function fractalNoise3D(x: number, y: number, z: number, options: FractalNoiseOptions = {}): number {
  const octaves = options.octaves ?? 3;
  const lacunarity = options.lacunarity ?? 2;
  const gain = options.gain ?? 0.5;
  const seed = options.seed ?? 0;
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += valueNoise3D(x * frequency, y * frequency, z * frequency, seed + octave * 17) * amplitude;
    total += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return total > 0 ? clamp(sum / total, 0, 1) : 0;
}

export function fractalNoise2D(x: number, y: number, options: FractalNoiseOptions = {}): number {
  return fractalNoise3D(x, y, 0.37, options);
}
