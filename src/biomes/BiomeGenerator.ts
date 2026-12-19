import { REGION_IDS } from '../data/regions';
import type { DisposalRegistry } from '../core/DisposalRegistry';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import type { TerrainHeightfield } from '../terrain/TerrainHeightfield';
import { hashToUint32 } from '../utilities/SeededRandom';
import { createBiomeInstancing } from './BiomeInstancing';
import { scatterBiomeDressing } from './BiomeScatter';
import { BIOME_DENSITY_PRESET_MAP, BIOME_EXCLUSION_ZONES, BIOME_SPECIES, BIOME_TEMPLATES } from './biomeProfiles';
import {
  BIOME_CATEGORIES,
  type BiomeCategory,
  type BiomeDensityPreset,
  type BiomeGenerationHandle,
  type BiomePlacementContext,
  type BiomeStats,
} from './biomeTypes';

export interface BiomeGeneratorOptions {
  readonly seed: string;
  readonly heightfield: TerrainHeightfield;
  readonly materials: MaterialLibrary;
  readonly resources: DisposalRegistry;
  readonly densityPreset?: BiomeDensityPreset;
}

/**
 * Generates deterministic biome dressing for one island heightfield. Terrain is
 * never modified; output is a compact instanced scene plus immutable metrics.
 */
export function generateBiomeDressing(options: BiomeGeneratorOptions): BiomeGenerationHandle {
  const started = performance.now();
  const densityPreset = options.densityPreset ?? 'balanced';
  const density = BIOME_DENSITY_PRESET_MAP[densityPreset];
  if (!density) throw new RangeError(`Unknown biome density preset: ${densityPreset}`);
  const templates = new Map(BIOME_TEMPLATES.map((template) => [template.id, template]));
  const context: BiomePlacementContext = {
    seed: options.seed,
    heightfield: options.heightfield,
    exclusions: BIOME_EXCLUSION_ZONES,
    noiseSeed: hashToUint32(`${options.seed}:biome-field`) % 100_003,
  };
  const scattered = scatterBiomeDressing(BIOME_SPECIES, templates, context, density.multiplier);
  const instanced = createBiomeInstancing(templates, scattered.placements, {
    materials: options.materials,
    resources: options.resources,
  });
  instanced.root.name = 'Island.BiomeDressing';

  const regionCounts = Object.fromEntries(REGION_IDS.map((id) => [id, 0])) as Record<(typeof REGION_IDS)[number], number>;
  const categoryCounts = Object.fromEntries(BIOME_CATEGORIES.map((id) => [id, 0])) as Record<BiomeCategory, number>;
  let vegetationInstances = 0;
  let decorationInstances = 0;
  for (const placement of scattered.placements) {
    regionCounts[placement.regionId] += 1;
    categoryCounts[placement.category] += 1;
    if (placement.layer === 'vegetation') vegetationInstances += 1;
    else decorationInstances += 1;
  }
  const generationMs = Number((performance.now() - started).toFixed(2));
  const stats: BiomeStats = Object.freeze({
    seed: options.seed,
    densityPreset,
    densityLabel: density.label,
    densityMultiplier: density.multiplier,
    generationMs,
    instanceCount: scattered.placements.length,
    vegetationInstanceCount: vegetationInstances,
    naturalDecorationInstanceCount: decorationInstances,
    templateCount: instanced.templateStats.length,
    uniqueGeometryCount: instanced.uniqueGeometryCount,
    uniqueMaterialCount: instanced.uniqueMaterialCount,
    drawCalls: instanced.drawCalls,
    triangleCount: instanced.triangleCount,
    estimatedMemoryBytes: instanced.estimatedMemoryBytes,
    placementsAttempted: scattered.attempted,
    placementsRejected: scattered.rejected,
    regionCounts: Object.freeze(regionCounts),
    categoryCounts: Object.freeze(categoryCounts),
    templates: instanced.templateStats,
  });

  return {
    root: instanced.root,
    vegetationRoot: instanced.vegetationRoot,
    decorationRoot: instanced.decorationRoot,
    stats,
    dispose(): void {
      instanced.dispose();
    },
  };
}
