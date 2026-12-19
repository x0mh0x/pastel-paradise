import type { IslandViewId } from '../camera/IslandShowcaseCamera';
import type { RegionId } from '../data/regions';
import type { TerrainMaterialId, TerrainRegionBounds } from '../terrain/types';
import type { BiomeStats } from '../biomes/biomeTypes';

export interface IslandRegionSnapshot {
  readonly id: RegionId;
  readonly displayName: string;
  readonly terrainIdentity: string;
  readonly description: string;
  readonly center: Readonly<{ x: number; z: number }>;
  readonly radius: number;
  readonly bounds: TerrainRegionBounds;
  readonly elevation: Readonly<{ min: number; base: number; max: number }>;
  readonly materialProfile: Readonly<{
    dominant: TerrainMaterialId;
    secondary: TerrainMaterialId;
    accentColor: string;
  }>;
  readonly overlayColor: string;
  readonly recommendedView: string;
}

export type IslandGenerationStatus = 'ready' | 'error';

export interface IslandBiomeSnapshot extends BiomeStats {
  readonly visible: boolean;
  readonly vegetationVisible: boolean;
  readonly naturalDecorationVisible: boolean;
}

export interface IslandSnapshot {
  readonly name: string;
  readonly seed: string;
  readonly revision: number;
  readonly status: IslandGenerationStatus;
  readonly generationMs: number;
  readonly terrainGenerationMs: number;
  readonly width: number;
  readonly depth: number;
  readonly resolution: number;
  readonly seaLevel: number;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly waterVertexCount: number;
  readonly waterTriangleCount: number;
  readonly sceneTriangleCount: number;
  readonly terrainMeshCount: number;
  readonly waterMeshCount: number;
  readonly meshCount: number;
  readonly materialFamilyCount: number;
  readonly renderMaterialCount: number;
  readonly estimatedMemoryBytes: number;
  readonly regions: readonly IslandRegionSnapshot[];
  readonly activeView: IslandViewId;
  readonly regionOverlayVisible: boolean;
  readonly regionOverlayRingCount: number;
  readonly regionOverlayLabelCount: number;
  /** Terrain + water foundation metrics remain stable for M4.1 consumers. */
  readonly biome: IslandBiomeSnapshot;
  readonly totalSceneTriangleCount: number;
  readonly totalMeshCount: number;
  readonly totalEstimatedMemoryBytes: number;
}
