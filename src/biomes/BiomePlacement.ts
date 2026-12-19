import { Vector3 } from 'three';
import { ISLAND_REGIONS, regionWeightAt } from '../terrain/regions';
import { terrainValueNoise2D } from '../terrain/terrainNoise';
import { clamp } from '../utilities/math';
import { hashToUint32 } from '../utilities/SeededRandom';
import type {
  BiomeExclusionZone,
  BiomePlacementCandidate,
  BiomePlacementContext,
  BiomeSpeciesDefinition,
} from './biomeTypes';

const SHORE_DIRECTIONS = 8;
const SHORE_STEP = 0.8;

/**
 * Estimates signed distance to the waterline by probing eight radial
 * directions over the M4.1 heightfield. Underwater samples return a negative
 * value; distant inland samples return maxDistance.
 */
export function estimateShoreDistance(
  heightfield: BiomePlacementContext['heightfield'],
  x: number,
  z: number,
  maxDistance = 12,
): number {
  const seaLevel = heightfield.config.seaLevel;
  const centerHeight = heightfield.sampleHeight(x, z);
  if (centerHeight <= seaLevel) return -1;
  let nearest = maxDistance;
  for (let direction = 0; direction < SHORE_DIRECTIONS; direction += 1) {
    const angle = (direction / SHORE_DIRECTIONS) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    for (let distance = SHORE_STEP; distance <= nearest && distance <= maxDistance; distance += SHORE_STEP) {
      if (heightfield.sampleHeight(x + dx * distance, z + dz * distance) <= seaLevel) {
        nearest = Math.min(nearest, distance);
        break;
      }
    }
  }
  return nearest;
}

export function sampleBiomeCandidate(
  species: BiomeSpeciesDefinition,
  context: BiomePlacementContext,
  x: number,
  z: number,
): BiomePlacementCandidate {
  const heightfield = context.heightfield;
  const normal = heightfield.sampleNormal(x, z, new Vector3());
  const height = heightfield.sampleHeight(x, z);
  const maxShore = species.maxShoreDistance ?? 12;
  const shoreDistance = estimateShoreDistance(heightfield, x, z, Math.max(maxShore, 8));
  const densityField = species.densityField;
  const speciesSeed = hashToUint32(`${context.seed}:density:${species.id}`) % 100_003;
  const densityNoise = densityField
    ? terrainValueNoise2D(
        x * densityField.frequency + (speciesSeed % 97) * 0.013,
        z * densityField.frequency - (speciesSeed % 71) * 0.017,
        speciesSeed + context.noiseSeed,
      )
    : 1;
  return {
    x,
    z,
    height,
    normal,
    slope: clamp(1 - normal.y, 0, 1),
    shoreDistance,
    regionWeight: regionWeightAt(ISLAND_REGIONS[species.regionId], x, z),
    densityNoise,
  };
}

export type BiomeRejectionReason =
  | 'region-weight'
  | 'elevation'
  | 'slope'
  | 'shoreline-min'
  | 'shoreline-max'
  | 'density-field'
  | 'exclusion-zone';

export function rejectionReasonForCandidate(
  species: BiomeSpeciesDefinition,
  candidate: BiomePlacementCandidate,
  exclusions: readonly BiomeExclusionZone[],
): BiomeRejectionReason | null {
  if (candidate.regionWeight < species.minRegionWeight) return 'region-weight';
  if (candidate.height < species.minElevation || candidate.height > species.maxElevation) return 'elevation';
  if (candidate.slope > species.maxSlope) return 'slope';
  if (candidate.shoreDistance < species.minShoreDistance) return 'shoreline-min';
  if (species.maxShoreDistance !== undefined && candidate.shoreDistance > species.maxShoreDistance) {
    return 'shoreline-max';
  }
  if (species.densityField && candidate.densityNoise < species.densityField.threshold) {
    return 'density-field';
  }
  if (findExclusionZone(candidate.x, candidate.z, species.category, species.layer, exclusions)) {
    return 'exclusion-zone';
  }
  return null;
}

export function evaluateBiomeCandidate(
  species: BiomeSpeciesDefinition,
  context: BiomePlacementContext,
  x: number,
  z: number,
): { readonly candidate: BiomePlacementCandidate; readonly rejection: BiomeRejectionReason | null } {
  const candidate = sampleBiomeCandidate(species, context, x, z);
  return {
    candidate,
    rejection: rejectionReasonForCandidate(species, candidate, context.exclusions),
  };
}

export function findExclusionZone(
  x: number,
  z: number,
  category: BiomeSpeciesDefinition['category'],
  layer: BiomeSpeciesDefinition['layer'],
  exclusions: readonly BiomeExclusionZone[],
): BiomeExclusionZone | null {
  for (const zone of exclusions) {
    const distance = Math.hypot(x - zone.center.x, z - zone.center.z);
    if (distance > zone.radius) continue;
    if (zone.excludedCategories && !zone.excludedCategories.includes(category)) continue;
    if (zone.excludedLayers && !zone.excludedLayers.includes(layer)) continue;
    return zone;
  }
  return null;
}

export function pointInRegionDisk(
  species: BiomeSpeciesDefinition,
  radiusScale: number,
  angle: number,
  radius: number,
): { readonly x: number; readonly z: number } {
  const region = ISLAND_REGIONS[species.regionId];
  const distance = Math.sqrt(radius) * region.radius * radiusScale;
  return {
    x: region.center.x + Math.cos(angle) * distance,
    z: region.center.z + Math.sin(angle) * distance,
  };
}
