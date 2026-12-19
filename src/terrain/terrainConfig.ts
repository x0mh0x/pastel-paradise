import { clamp } from '../utilities/math';
import type { TerrainConfig, TerrainConfigOverrides, TerrainDeformationConfig } from './types';

export const DEFAULT_ISLAND_SEED = 'pastel-paradise:m4.1:aurora-isle';

export const DEFAULT_TERRAIN_DEFORMATION: TerrainDeformationConfig = Object.freeze({
  macroAmplitude: 0.58,
  detailAmplitude: 0.2,
  warpStrength: 2.6,
  frequency: 0.047,
  octaves: 4,
  gain: 0.5,
});

export const DEFAULT_TERRAIN_CONFIG: TerrainConfig = Object.freeze({
  seed: DEFAULT_ISLAND_SEED,
  width: 160,
  depth: 160,
  resolution: 160,
  seaLevel: 0,
  minHeight: -6,
  maxHeight: 22,
  deformation: DEFAULT_TERRAIN_DEFORMATION,
});

export function resolveTerrainConfig(overrides: TerrainConfigOverrides = {}): TerrainConfig {
  const seed = (overrides.seed ?? DEFAULT_TERRAIN_CONFIG.seed).trim();
  const deformation = Object.freeze({
    ...DEFAULT_TERRAIN_DEFORMATION,
    ...(overrides.deformation ?? {}),
  });
  const config: TerrainConfig = Object.freeze({
    seed,
    width: overrides.width ?? DEFAULT_TERRAIN_CONFIG.width,
    depth: overrides.depth ?? DEFAULT_TERRAIN_CONFIG.depth,
    resolution: overrides.resolution ?? DEFAULT_TERRAIN_CONFIG.resolution,
    seaLevel: overrides.seaLevel ?? DEFAULT_TERRAIN_CONFIG.seaLevel,
    minHeight: overrides.minHeight ?? DEFAULT_TERRAIN_CONFIG.minHeight,
    maxHeight: overrides.maxHeight ?? DEFAULT_TERRAIN_CONFIG.maxHeight,
    deformation,
  });
  validateTerrainConfig(config);
  return config;
}

export function validateTerrainConfig(config: TerrainConfig): void {
  if (config.seed.length < 1 || config.seed.length > 96) {
    throw new RangeError('Terrain seed must contain between 1 and 96 characters.');
  }
  if (!Number.isFinite(config.width) || config.width < 24 || config.width > 512) {
    throw new RangeError('Terrain width must be a finite value between 24 and 512 meters.');
  }
  if (!Number.isFinite(config.depth) || config.depth < 24 || config.depth > 512) {
    throw new RangeError('Terrain depth must be a finite value between 24 and 512 meters.');
  }
  if (!Number.isInteger(config.resolution) || config.resolution < 16 || config.resolution > 384) {
    throw new RangeError('Terrain resolution must be an integer between 16 and 384 cells.');
  }
  if (!Number.isFinite(config.seaLevel)) {
    throw new RangeError('Terrain sea level must be finite.');
  }
  if (!Number.isFinite(config.minHeight) || !Number.isFinite(config.maxHeight)) {
    throw new RangeError('Terrain height limits must be finite.');
  }
  if (!(config.minHeight < config.seaLevel && config.seaLevel < config.maxHeight)) {
    throw new RangeError('Terrain height limits must bracket the sea level.');
  }
  if (config.maxHeight - config.minHeight > 80) {
    throw new RangeError('Terrain height range must not exceed 80 meters.');
  }
  const d = config.deformation;
  if (!Number.isFinite(d.macroAmplitude) || d.macroAmplitude < 0 || d.macroAmplitude > 6) {
    throw new RangeError('Terrain macro amplitude must be between 0 and 6 meters.');
  }
  if (!Number.isFinite(d.detailAmplitude) || d.detailAmplitude < 0 || d.detailAmplitude > 3) {
    throw new RangeError('Terrain detail amplitude must be between 0 and 3 meters.');
  }
  if (!Number.isFinite(d.warpStrength) || d.warpStrength < 0 || d.warpStrength > 20) {
    throw new RangeError('Terrain warp strength must be between 0 and 20.');
  }
  if (!Number.isFinite(d.frequency) || d.frequency <= 0 || d.frequency > 1) {
    throw new RangeError('Terrain frequency must be greater than zero and at most 1.');
  }
  if (!Number.isInteger(d.octaves) || d.octaves < 1 || d.octaves > 8) {
    throw new RangeError('Terrain octave count must be an integer between 1 and 8.');
  }
  if (!Number.isFinite(d.gain) || d.gain <= 0 || d.gain > 1) {
    throw new RangeError('Terrain noise gain must be greater than zero and at most 1.');
  }
}

export function clampTerrainHeight(config: TerrainConfig, height: number): number {
  return clamp(height, config.minHeight, config.maxHeight);
}
