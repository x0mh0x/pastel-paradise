import type { Group, Vector3 } from 'three';
import type { DisposalRegistry } from '../core/DisposalRegistry';
import type { RegionId } from '../data/regions';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import type { TerrainHeightfield } from '../terrain/TerrainHeightfield';

export const BIOME_LAYERS = ['vegetation', 'natural-decoration'] as const;
export type BiomeLayer = (typeof BIOME_LAYERS)[number];

export const BIOME_CATEGORIES = [
  'tree',
  'palm',
  'shrub',
  'flower',
  'groundcover',
  'fern',
  'mushroom',
  'rock',
  'driftwood',
  'coral',
  'luminous',
] as const;
export type BiomeCategory = (typeof BIOME_CATEGORIES)[number];

export const BIOME_DENSITY_PRESETS = ['light', 'balanced', 'lush'] as const;
export type BiomeDensityPreset = (typeof BIOME_DENSITY_PRESETS)[number];

export interface BiomeDensityPresetDefinition {
  readonly id: BiomeDensityPreset;
  readonly label: string;
  readonly multiplier: number;
}

export interface BiomeBuildContext {
  readonly materials: MaterialLibrary;
  readonly resources: DisposalRegistry;
}

export interface BiomeTemplateDefinition {
  readonly id: string;
  readonly label: string;
  readonly category: BiomeCategory;
  readonly layer: BiomeLayer;
  readonly seedKey: string;
  /** Vertical offset in meters applied after scale to avoid floating roots/rock bases. */
  readonly groundOffset: number;
  readonly build: (context: BiomeBuildContext) => Group;
}

export interface BiomeClusterDefinition {
  readonly minMembers: number;
  readonly maxMembers: number;
  readonly radius: number;
}

export interface BiomeDensityFieldDefinition {
  readonly frequency: number;
  /** Minimum 2D noise value required for a candidate to be accepted. */
  readonly threshold: number;
}

export interface BiomeSpeciesDefinition {
  readonly id: string;
  readonly label: string;
  readonly regionId: RegionId;
  readonly templateId: string;
  readonly layer: BiomeLayer;
  readonly category: BiomeCategory;
  readonly spacingGroup: string;
  /** Balanced-density instance target before density multiplier and validation. */
  readonly count: number;
  readonly minSpacing: number;
  readonly maxSlope: number;
  readonly minElevation: number;
  readonly maxElevation: number;
  readonly minShoreDistance: number;
  readonly maxShoreDistance?: number;
  readonly minRegionWeight: number;
  readonly scaleRange: readonly [number, number];
  readonly normalAlign: number;
  readonly tintRange: readonly [number, number];
  readonly cluster?: BiomeClusterDefinition;
  readonly densityField?: BiomeDensityFieldDefinition;
}

export interface BiomeExclusionZone {
  readonly id: string;
  readonly label: string;
  readonly center: Readonly<{ x: number; z: number }>;
  readonly radius: number;
  /** Categories excluded from this clearing. Omit to exclude every category. */
  readonly excludedCategories?: readonly BiomeCategory[];
  readonly excludedLayers?: readonly BiomeLayer[];
}

export interface BiomeRegionProfile {
  readonly regionId: RegionId;
  readonly title: string;
  readonly character: string;
  readonly speciesIds: readonly string[];
  readonly signatureSpeciesIds: readonly string[];
}

export interface BiomePlacement {
  readonly speciesId: string;
  readonly templateId: string;
  readonly regionId: RegionId;
  readonly layer: BiomeLayer;
  readonly category: BiomeCategory;
  readonly spacingGroup: string;
  readonly spacing: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly terrainHeight: number;
  readonly shoreDistance: number;
  readonly normal: readonly [number, number, number];
  readonly rotationY: number;
  readonly scale: number;
  readonly normalAlign: number;
  readonly tint: number;
  readonly clusterId: number | null;
}

export interface BiomePlacementCandidate {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly normal: Vector3;
  readonly slope: number;
  readonly shoreDistance: number;
  readonly regionWeight: number;
  readonly densityNoise: number;
}

export interface BiomePlacementContext {
  readonly seed: string;
  readonly heightfield: TerrainHeightfield;
  readonly exclusions: readonly BiomeExclusionZone[];
  readonly noiseSeed: number;
}

export interface BiomeTemplateStats {
  readonly id: string;
  readonly label: string;
  readonly category: BiomeCategory;
  readonly layer: BiomeLayer;
  readonly instanceCount: number;
  readonly childMeshCount: number;
  readonly triangleCount: number;
  readonly estimatedMemoryBytes: number;
}

export interface BiomeStats {
  readonly seed: string;
  readonly densityPreset: BiomeDensityPreset;
  readonly densityLabel: string;
  readonly densityMultiplier: number;
  readonly generationMs: number;
  readonly instanceCount: number;
  readonly vegetationInstanceCount: number;
  readonly naturalDecorationInstanceCount: number;
  readonly templateCount: number;
  readonly uniqueGeometryCount: number;
  readonly uniqueMaterialCount: number;
  readonly drawCalls: number;
  readonly triangleCount: number;
  readonly estimatedMemoryBytes: number;
  readonly placementsAttempted: number;
  readonly placementsRejected: number;
  readonly regionCounts: Readonly<Record<RegionId, number>>;
  readonly categoryCounts: Readonly<Record<BiomeCategory, number>>;
  readonly templates: readonly BiomeTemplateStats[];
}

export interface BiomeGenerationHandle {
  readonly root: Group;
  readonly vegetationRoot: Group;
  readonly decorationRoot: Group;
  readonly stats: BiomeStats;
  dispose(): void;
}

export interface BiomeValidationIssue {
  readonly placementIndex: number;
  readonly speciesId: string;
  readonly issue: string;
}
