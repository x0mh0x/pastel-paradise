import type { RegionId } from '../data/regions';

export const TERRAIN_MATERIAL_IDS = [
  'grass',
  'meadowGrass',
  'forestGround',
  'sandyBeach',
  'rockyMountain',
  'cliff',
  'darkSoil',
] as const;

export type TerrainMaterialId = (typeof TERRAIN_MATERIAL_IDS)[number];

export const TERRAIN_PROFILE_IDS = [
  'flatUndulating',
  'rollingHills',
  'mountainous',
  'coastalSlope',
  'raisedPlateau',
] as const;

export type TerrainProfileId = (typeof TERRAIN_PROFILE_IDS)[number];

export interface TerrainDeformationConfig {
  /** Large-scale rolling undulation amplitude in meters. */
  readonly macroAmplitude: number;
  /** Fine surface undulation amplitude in meters. */
  readonly detailAmplitude: number;
  /** Domain warp strength applied to lowland noise. */
  readonly warpStrength: number;
  /** Base macro noise frequency in cycles per meter. */
  readonly frequency: number;
  readonly octaves: number;
  readonly gain: number;
}

export interface TerrainConfig {
  readonly seed: string;
  readonly width: number;
  readonly depth: number;
  /** Number of grid cells along each axis. Vertices per side = resolution + 1. */
  readonly resolution: number;
  readonly seaLevel: number;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly deformation: TerrainDeformationConfig;
}

export type TerrainConfigOverrides = Partial<
  Omit<TerrainConfig, 'deformation'>
> & {
  readonly deformation?: Partial<TerrainDeformationConfig>;
};

export interface TerrainProfileInput {
  readonly x: number;
  readonly z: number;
  /** Low-frequency noise in [0, 1]. */
  readonly noise: number;
  /** Higher-frequency detail noise in [0, 1]. */
  readonly detail: number;
  /** Ridged noise in [0, 1]. */
  readonly ridge: number;
  /** Profile-specific normalized distance: 0 at the feature center / shore. */
  readonly distance: number;
}

export interface TerrainProfileOptions {
  readonly baseHeight?: number;
  readonly amplitude?: number;
  readonly slope?: number;
  readonly height?: number;
  readonly innerRadius?: number;
}

export interface TerrainProfile {
  readonly id: TerrainProfileId;
  readonly label: string;
  readonly description: string;
  evaluate(input: TerrainProfileInput, options?: TerrainProfileOptions): number;
}

export interface TerrainRegionBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface TerrainRegionMaterialProfile {
  readonly dominant: TerrainMaterialId;
  readonly secondary: TerrainMaterialId;
  readonly accentColor: string;
}

export interface TerrainRegionDefinition {
  readonly id: RegionId;
  readonly displayName: string;
  readonly terrainIdentity: string;
  readonly description: string;
  readonly center: Readonly<{ x: number; z: number }>;
  readonly radius: number;
  readonly falloff: number;
  readonly bounds: TerrainRegionBounds;
  readonly elevation: Readonly<{ min: number; base: number; max: number }>;
  readonly materialProfile: TerrainRegionMaterialProfile;
  readonly overlayColor: string;
  readonly recommendedView: string;
  readonly futureContentHooks: readonly string[];
}

export interface TerrainMaterialDefinition {
  readonly id: TerrainMaterialId;
  readonly label: string;
  readonly baseColor: string;
  readonly accentColor: string;
  readonly detailColor: string;
  readonly roughness: number;
  readonly description: string;
}

export interface TerrainMaterialSampleInput {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly slope: number;
  readonly regionWeights: Float32Array;
  readonly patchNoise: number;
  readonly detailNoise: number;
  readonly ridgeNoise: number;
}

export interface TerrainStats {
  readonly seed: string;
  readonly width: number;
  readonly depth: number;
  readonly resolution: number;
  readonly seaLevel: number;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly terrainMeshCount: number;
  readonly waterMeshCount: number;
  readonly meshCount: number;
  readonly materialFamilyCount: number;
  readonly renderMaterialCount: number;
  readonly estimatedMemoryBytes: number;
  readonly generationMs: number;
}

export interface TerrainGeometryResult {
  readonly geometry: import('three').BufferGeometry;
  readonly heightfield: import('./TerrainHeightfield').TerrainHeightfield;
  readonly stats: TerrainStats;
}
