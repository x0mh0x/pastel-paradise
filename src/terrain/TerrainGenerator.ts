import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
} from 'three';
import { clamp } from '../utilities/math';
import { TerrainHeightfield } from './TerrainHeightfield';
import { IslandElevationModel } from './islandModel';
import { computeRegionWeights } from './regions';
import { resolveTerrainConfig } from './terrainConfig';
import { evaluateTerrainMaterialColor } from './TerrainMaterialSystem';
import {
  TERRAIN_MATERIAL_IDS,
  type TerrainConfigOverrides,
  type TerrainGeometryResult,
  type TerrainStats,
} from './types';
import { REGION_IDS } from '../data/regions';

/**
 * Builds the indexed, vertex-colored island surface from the deterministic
 * elevation model. Geometry is generated once per seed; runtime water motion
 * never regenerates terrain.
 */
export function generateIslandTerrain(overrides: TerrainConfigOverrides = {}): TerrainGeometryResult {
  const started = performance.now();
  const config = resolveTerrainConfig(overrides);
  const model = new IslandElevationModel(config);
  const heightfield = new TerrainHeightfield(config, (x, z) => model.sample(x, z));

  const side = heightfield.verticesPerSide;
  const resolution = config.resolution;
  const vertexCount = side * side;
  const triangleCount = resolution * resolution * 2;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(triangleCount * 3);
  const regionWeights = new Float32Array(REGION_IDS.length);
  const materialWeights = new Float32Array(TERRAIN_MATERIAL_IDS.length);
  const normal = new Vector3();
  const halfWidth = config.width * 0.5;
  const halfDepth = config.depth * 0.5;

  for (let iz = 0; iz < side; iz += 1) {
    const z = -halfDepth + iz * heightfield.cellDepth;
    const v = iz / resolution;
    for (let ix = 0; ix < side; ix += 1) {
      const x = -halfWidth + ix * heightfield.cellWidth;
      const u = ix / resolution;
      const vertex = iz * side + ix;
      const height = heightfield.heights[vertex] ?? config.seaLevel;
      heightfield.sampleNormal(x, z, normal);
      computeRegionWeights(x, z, regionWeights);
      const color = evaluateTerrainMaterialColor(
        {
          x,
          z,
          height,
          slope: clamp(1 - normal.y, 0, 1),
          regionWeights,
          patchNoise: model.patchNoiseAt(x, z),
          detailNoise: model.materialDetailNoiseAt(x, z),
          ridgeNoise: model.materialRidgeNoiseAt(x, z),
        },
        materialWeights,
      );

      const p = vertex * 3;
      positions[p] = x;
      positions[p + 1] = height;
      positions[p + 2] = z;
      normals[p] = normal.x;
      normals[p + 1] = normal.y;
      normals[p + 2] = normal.z;
      const uv = vertex * 2;
      uvs[uv] = u;
      uvs[uv + 1] = v;
      colors[p] = color[0];
      colors[p + 1] = color[1];
      colors[p + 2] = color[2];
    }
  }

  let index = 0;
  for (let iz = 0; iz < resolution; iz += 1) {
    for (let ix = 0; ix < resolution; ix += 1) {
      const a = iz * side + ix;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      // Upward winding for a +x/+z grid.
      indices[index] = a;
      indices[index + 1] = c;
      indices[index + 2] = b;
      indices[index + 3] = b;
      indices[index + 4] = c;
      indices[index + 5] = d;
      index += 6;
    }
  }

  const geometry = new BufferGeometry();
  geometry.name = 'IslandTerrainGeometry';
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.terrainSeed = config.seed;

  const estimatedMemoryBytes =
    vertexCount * (3 + 3 + 2 + 3) * Float32Array.BYTES_PER_ELEMENT +
    indices.byteLength +
    heightfield.heights.byteLength;
  const generationMs = Number((performance.now() - started).toFixed(2));
  const stats: TerrainStats = Object.freeze({
    seed: config.seed,
    width: config.width,
    depth: config.depth,
    resolution,
    seaLevel: config.seaLevel,
    minHeight: Number(heightfield.minHeight.toFixed(3)),
    maxHeight: Number(heightfield.maxHeight.toFixed(3)),
    vertexCount,
    triangleCount,
    terrainMeshCount: 1,
    waterMeshCount: 1,
    meshCount: 2,
    materialFamilyCount: TERRAIN_MATERIAL_IDS.length,
    renderMaterialCount: 2,
    estimatedMemoryBytes,
    generationMs,
  });

  return Object.freeze({ geometry, heightfield, stats });
}
