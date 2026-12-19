export type GardenAssetCategory =
  | 'building'
  | 'tree'
  | 'bush'
  | 'flower'
  | 'ground-plant'
  | 'decorative-foliage'
  | 'material-study'
  | 'geometry-study';

export interface GardenBounds {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
  readonly size: readonly [number, number, number];
}

export type GardenGenerationStatus = 'ready' | 'invalid' | 'error';

export interface GardenAssetRecord {
  readonly id: string;
  readonly label: string;
  readonly category: GardenAssetCategory;
  readonly generator: string;
  readonly seed: string;
  readonly meshCount: number;
  readonly triangleCount: number;
  readonly vertexCount: number;
  readonly materialCount: number;
  readonly geometryCount: number;
  readonly bounds: GardenBounds;
  readonly generationStatus: GardenGenerationStatus;
  readonly issues: readonly string[];
  readonly generationMs: number;
}

export interface GardenSnapshot {
  readonly seed: string;
  readonly revision: number;
  readonly totalGenerationMs: number;
  readonly assets: readonly GardenAssetRecord[];
  readonly totalMeshes: number;
  readonly totalTriangles: number;
  readonly totalVertices: number;
  readonly totalMaterialKeys: number;
  readonly totalGeometryCount: number;
  readonly materialPresets: readonly string[];
  readonly geometryExamples: readonly string[];
}
