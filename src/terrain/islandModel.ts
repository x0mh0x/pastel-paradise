import { REGION_IDS, type RegionId } from '../data/regions';
import { clamp, smoothstep } from '../utilities/math';
import { hashToUint32 } from '../utilities/SeededRandom';
import { terrainFractalNoise2D } from './terrainNoise';
import { TERRAIN_PROFILES } from './profiles';
import {
  computeRegionWeights,
  ISLAND_REGIONS,
  REGION_INDEX,
  regionInfluenceStrength,
  regionNormalizedDistance,
} from './regions';
import { clampTerrainHeight } from './terrainConfig';
import type { TerrainConfig } from './types';

/**
 * Art-directed island elevation model. Lowland deformation comes from the
 * configurable noise profile, while each region contributes a recognizable
 * elevation identity through the reusable terrain profiles.
 */
export class IslandElevationModel {
  readonly config: TerrainConfig;
  private readonly seedNumber: number;
  private readonly localWeights = new Float32Array(REGION_IDS.length);

  constructor(config: TerrainConfig) {
    this.config = config;
    this.seedNumber = hashToUint32(config.seed) % 100_003;
  }

  /** Samples elevation and optionally fills the six region influences. */
  sample(x: number, z: number, outRegionWeights?: Float32Array): number {
    const weights = computeRegionWeights(x, z, outRegionWeights ?? this.localWeights);
    const d = this.config.deformation;

    const warpX = (this.noise(x, z, 0.032, 3, 41) - 0.5) * 2 * d.warpStrength;
    const warpZ = (this.noise(x, z, 0.032, 3, 47) - 0.5) * 2 * d.warpStrength;
    const macro = this.noise(x + warpX, z + warpZ, d.frequency, d.octaves, 1);
    const detail = this.noise(x + warpX * 0.35, z + warpZ * 0.35, 0.24, 3, 7);

    const angle = Math.atan2(z, x);
    const radial = Math.hypot(x / 1.08, z / 0.92);
    const harmonic =
      3.1 * Math.sin(3 * angle + 0.55) +
      1.8 * Math.sin(5 * angle - 1.1) +
      1.0 * Math.sin(8 * angle + 2.0);
    const bayDelta = Math.atan2(Math.sin(angle - 1.42), Math.cos(angle - 1.42));
    const coralBay = 5.2 * Math.exp(-Math.pow(bayDelta / 0.28, 2));
    const coastNoise = (this.noise(x, z, 0.036, 3, 17) - 0.5) * 3.0;
    const coastRadius = 40.5 + harmonic + coastNoise - coralBay;
    const inland = coastRadius - radial;

    // Continuous seabed-to-land transition: deep ocean floor, broad beach
    // shelf, then a settled lowland plateau around the island's interior.
    const coastBlend = smoothstep(-8, 6, inland);
    let height = -3.8 + (1.35 + 3.8) * coastBlend;
    const landMask = smoothstep(-1.2, 7, inland);
    height += (macro - 0.5) * 2 * d.macroAmplitude * landMask;
    height += (detail - 0.5) * 2 * d.detailAmplitude * landMask;

    const localNoise = this.noise(x, z, 0.105, 4, 23);
    const localDetail = this.noise(x, z, 0.31, 3, 29);
    const ridgeSample = this.noise(x, z, 0.086, 4, 31);
    const ridge = 1 - Math.abs(2 * ridgeSample - 1);

    height = this.blendRegion(height, x, z, weights, 'welcome-village', localNoise, localDetail, ridge);
    height = this.blendRegion(height, x, z, weights, 'blossom-meadows', localNoise, localDetail, ridge);
    height = this.blendRegion(height, x, z, weights, 'whispering-woods', localNoise, localDetail, ridge);
    height = this.blendRegion(height, x, z, weights, 'coral-coast', localNoise, localDetail, ridge);
    height = this.blendRegion(height, x, z, weights, 'cloudberry-peaks', localNoise, localDetail, ridge);
    height = this.blendRegion(height, x, z, weights, 'starlight-gardens', localNoise, localDetail, ridge);

    return clampTerrainHeight(this.config, height);
  }

  heightAt(x: number, z: number): number {
    return this.sample(x, z);
  }

  patchNoiseAt(x: number, z: number): number {
    return this.noise(x, z, 0.24, 3, 53);
  }

  materialDetailNoiseAt(x: number, z: number): number {
    return this.noise(x, z, 0.66, 3, 59);
  }

  materialRidgeNoiseAt(x: number, z: number): number {
    const sample = this.noise(x, z, 0.12, 3, 61);
    return 1 - Math.abs(2 * sample - 1);
  }

  private blendRegion(
    current: number,
    x: number,
    z: number,
    weights: Float32Array,
    id: RegionId,
    noise: number,
    detail: number,
    ridge: number,
  ): number {
    const definition = ISLAND_REGIONS[id];
    const distance = regionNormalizedDistance(definition, x, z);
    // The elevated garden needs a clearly readable tableland crown rather than
    // a broad dome, so its core mask stays full until the plateau rim.
    let weight = weights[REGION_INDEX[id]] ?? 0;
    if (id === 'starlight-gardens') {
      const angle = Math.atan2(z - definition.center.z, x - definition.center.x);
      const organicDistance =
        distance * (1 + 0.07 * Math.sin(3 * angle + 0.8) + 0.045 * Math.sin(5 * angle - 0.4));
      weight = 1 - smoothstep(0.64, 1.05, organicDistance);
    }
    if (weight <= 0) return current;
    const input = { x, z, noise, detail, ridge, distance };
    let target: number;

    switch (id) {
      case 'welcome-village':
        target = TERRAIN_PROFILES.flatUndulating.evaluate(input, {
          baseHeight: definition.elevation.base,
          amplitude: 0.24,
        });
        break;
      case 'blossom-meadows':
        target = TERRAIN_PROFILES.rollingHills.evaluate(input, {
          baseHeight: 2.0,
          amplitude: 4.0,
        });
        break;
      case 'whispering-woods':
        target = TERRAIN_PROFILES.rollingHills.evaluate(input, {
          baseHeight: 3.9,
          amplitude: 2.3,
        });
        break;
      case 'coral-coast':
        target = TERRAIN_PROFILES.coastalSlope.evaluate(input, {
          baseHeight: 0.22,
          slope: 1.64,
          amplitude: 0.3,
        });
        break;
      case 'cloudberry-peaks': {
        const mountain = TERRAIN_PROFILES.mountainous.evaluate(input, {
          baseHeight: 3.4,
          amplitude: 7.8,
        });
        const primary = Math.exp(-Math.pow((x + 12) / 7.2, 2) - Math.pow((z + 27) / 6.2, 2)) * 5.4;
        const secondary = Math.exp(-Math.pow((x + 1.5) / 5.8, 2) - Math.pow((z + 25.5) / 5.1, 2)) * 4.1;
        const foothill = Math.exp(-Math.pow((x + 17) / 5.8, 2) - Math.pow((z + 20.5) / 4.8, 2)) * 2.4;
        target = mountain + primary + secondary + foothill;
        break;
      }
      case 'starlight-gardens': {
        const plateau = TERRAIN_PROFILES.raisedPlateau.evaluate(input, {
          baseHeight: 3.25,
          height: 4.25,
          innerRadius: 0.64,
          amplitude: 0.28,
        });
        const calmBasin = Math.exp(-Math.pow(distance * 2.7, 2)) * 0.16;
        target = plateau - calmBasin;
        break;
      }
    }

    const strength = regionInfluenceStrength(definition);
    return current + (target - current) * clamp(weight * strength, 0, 1);
  }

  private noise(x: number, z: number, frequency: number, octaves: number, salt: number): number {
    return terrainFractalNoise2D(x * frequency + salt * 0.713, z * frequency - salt * 0.391, {
      octaves,
      gain: this.config.deformation.gain,
      lacunarity: 2,
      seed: this.seedNumber + salt * 97,
    });
  }
}
