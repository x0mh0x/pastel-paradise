import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { REGION_CATALOG, REGION_IDS } from '../../src/data/regions';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { IslandWater } from '../../src/terrain/IslandWater';
import { IslandElevationModel } from '../../src/terrain/islandModel';
import { TERRAIN_PROFILE_LIST, TERRAIN_PROFILES } from '../../src/terrain/profiles';
import {
  computeRegionWeights,
  ISLAND_REGION_LIST,
  ISLAND_REGIONS,
  regionContains,
  regionNormalizedDistance,
  regionWeightAt,
} from '../../src/terrain/regions';
import { resolveTerrainConfig, validateTerrainConfig } from '../../src/terrain/terrainConfig';
import { generateIslandTerrain } from '../../src/terrain/TerrainGenerator';
import { TerrainHeightfield } from '../../src/terrain/TerrainHeightfield';
import {
  computeTerrainMaterialWeights,
  evaluateTerrainMaterialColor,
  evaluateTerrainMaterials,
  TERRAIN_MATERIAL_DEFINITIONS,
  TERRAIN_MATERIAL_LIST,
} from '../../src/terrain/TerrainMaterialSystem';
import {
  TERRAIN_MATERIAL_IDS,
  TERRAIN_PROFILE_IDS,
  type TerrainMaterialId,
} from '../../src/terrain/types';
import { validateGeometry } from '../../src/geometry/validation';
import { IslandTerrainWorld } from '../../src/world/IslandTerrainWorld';

function sampleMaterialsAt(model: IslandElevationModel, heightfield: TerrainHeightfield, x: number, z: number) {
  const regionWeights = new Float32Array(REGION_IDS.length);
  computeRegionWeights(x, z, regionWeights);
  return evaluateTerrainMaterials({
    x,
    z,
    height: heightfield.sampleHeight(x, z),
    slope: 1 - heightfield.sampleNormal(x, z).y,
    regionWeights,
    patchNoise: model.patchNoiseAt(x, z),
    detailNoise: model.materialDetailNoiseAt(x, z),
    ridgeNoise: model.materialRidgeNoiseAt(x, z),
  });
}

function dominantMaterial(weights: Readonly<Record<TerrainMaterialId, number>>): TerrainMaterialId {
  return TERRAIN_MATERIAL_IDS.reduce((best, id) => (weights[id] > weights[best] ? id : best), TERRAIN_MATERIAL_IDS[0]);
}

describe('terrain configuration and profiles', () => {
  it('resolves immutable defaults and trims seed input', () => {
    const defaults = resolveTerrainConfig();
    expect(defaults.seed).toBe('pastel-paradise:m4.1:aurora-isle');
    expect(defaults.width).toBe(160);
    expect(defaults.depth).toBe(160);
    expect(defaults.resolution).toBe(160);
    expect(defaults.seaLevel).toBe(0);
    expect(Object.isFrozen(defaults)).toBe(true);
    expect(Object.isFrozen(defaults.deformation)).toBe(true);

    const custom = resolveTerrainConfig({
      seed: '  unit-island  ',
      width: 120,
      depth: 140,
      resolution: 48,
      deformation: { macroAmplitude: 0.8, octaves: 3 },
    });
    expect(custom.seed).toBe('unit-island');
    expect(custom.width).toBe(120);
    expect(custom.deformation.macroAmplitude).toBe(0.8);
    expect(custom.deformation.octaves).toBe(3);
    expect(custom.deformation.detailAmplitude).toBe(defaults.deformation.detailAmplitude);
  });

  it('rejects invalid terrain configurations with clear errors', () => {
    const invalid = [
      { seed: '' },
      { width: 12 },
      { width: Number.NaN },
      { depth: 600 },
      { resolution: 12 },
      { resolution: 48.5 },
      { seaLevel: 0, minHeight: 1, maxHeight: 5 },
      { minHeight: -90, maxHeight: 10 },
      { deformation: { macroAmplitude: -1 } },
      { deformation: { detailAmplitude: Number.POSITIVE_INFINITY } },
      { deformation: { warpStrength: 30 } },
      { deformation: { frequency: 0 } },
      { deformation: { octaves: 0 } },
      { deformation: { gain: 0 } },
    ];
    for (const overrides of invalid) {
      expect(() => resolveTerrainConfig(overrides), JSON.stringify(overrides)).toThrow(RangeError);
    }
    expect(() => validateTerrainConfig(resolveTerrainConfig({ seed: 'x'.repeat(97) }))).toThrow(RangeError);
  });

  it('provides all five reusable deterministic elevation profiles', () => {
    expect(TERRAIN_PROFILE_IDS).toEqual([
      'flatUndulating',
      'rollingHills',
      'mountainous',
      'coastalSlope',
      'raisedPlateau',
    ]);
    expect(TERRAIN_PROFILE_LIST.map((profile) => profile.id)).toEqual([...TERRAIN_PROFILE_IDS]);
    const input = { x: -4, z: 7, noise: 0.72, detail: 0.61, ridge: 0.83, distance: 0.4 };
    for (const id of TERRAIN_PROFILE_IDS) {
      const first = TERRAIN_PROFILES[id].evaluate(input);
      const second = TERRAIN_PROFILES[id].evaluate(input);
      expect(Number.isFinite(first)).toBe(true);
      expect(first).toBe(second);
    }
    expect(TERRAIN_PROFILES.rollingHills.evaluate({ ...input, noise: 0.95 })).toBeGreaterThan(
      TERRAIN_PROFILES.rollingHills.evaluate({ ...input, noise: 0.05 }),
    );
    expect(TERRAIN_PROFILES.mountainous.evaluate({ ...input, ridge: 0.98 })).toBeGreaterThan(
      TERRAIN_PROFILES.mountainous.evaluate({ ...input, ridge: 0.08 }),
    );
    expect(TERRAIN_PROFILES.coastalSlope.evaluate({ ...input, distance: 1 })).toBeGreaterThan(
      TERRAIN_PROFILES.coastalSlope.evaluate({ ...input, distance: 0 }),
    );
    expect(TERRAIN_PROFILES.raisedPlateau.evaluate({ ...input, distance: 0 })).toBeGreaterThan(
      TERRAIN_PROFILES.raisedPlateau.evaluate({ ...input, distance: 1 }),
    );
  });
});

describe('region definition system', () => {
  it('defines all six planned regions with stable identities and spatial bounds', () => {
    expect(ISLAND_REGION_LIST).toHaveLength(6);
    expect(ISLAND_REGION_LIST.map((region) => region.id)).toEqual([...REGION_IDS]);
    const centers = new Set<string>();
    for (const region of ISLAND_REGION_LIST) {
      expect(region.displayName).toBe(REGION_CATALOG[region.id].displayName);
      expect(region.description.length).toBeGreaterThan(20);
      expect(region.terrainIdentity.length).toBeGreaterThan(5);
      expect(region.radius).toBeGreaterThan(8);
      expect(region.bounds.minX).toBeCloseTo(region.center.x - region.radius, 6);
      expect(region.bounds.maxX).toBeCloseTo(region.center.x + region.radius, 6);
      expect(region.bounds.minZ).toBeCloseTo(region.center.z - region.radius, 6);
      expect(region.bounds.maxZ).toBeCloseTo(region.center.z + region.radius, 6);
      expect(regionContains(region, region.center.x, region.center.z)).toBe(true);
      expect(regionContains(region, region.center.x + 200, region.center.z)).toBe(false);
      expect(region.elevation.min).toBeLessThanOrEqual(region.elevation.base);
      expect(region.elevation.base).toBeLessThanOrEqual(region.elevation.max);
      expect(TERRAIN_MATERIAL_IDS).toContain(region.materialProfile.dominant);
      expect(TERRAIN_MATERIAL_IDS).toContain(region.materialProfile.secondary);
      expect(region.futureContentHooks.length).toBeGreaterThan(0);
      expect(regionWeightAt(region, region.center.x, region.center.z)).toBeCloseTo(1, 6);
      centers.add(`${region.center.x}:${region.center.z}`);
    }
    expect(centers.size).toBe(6);
    expect(ISLAND_REGIONS['welcome-village'].center).toEqual({ x: 0, z: 0 });
  });

  it('computes smooth region weights for every planned region', () => {
    const target = new Float32Array(REGION_IDS.length);
    for (const region of ISLAND_REGION_LIST) {
      computeRegionWeights(region.center.x, region.center.z, target);
      expect(target[ISLAND_REGION_LIST.indexOf(region)]).toBeCloseTo(1, 6);
      expect(regionNormalizedDistance(region, region.center.x, region.center.z)).toBe(0);
      expect(regionWeightAt(region, region.bounds.maxX + 20, region.center.z)).toBe(0);
    }
    expect(target).toHaveLength(6);
  });
});

describe('terrain generator and heightfield', () => {
  it('is deterministic for a seed and produces different terrain for another seed', () => {
    const first = generateIslandTerrain({ seed: 'terrain-unit-seed', resolution: 64 });
    const second = generateIslandTerrain({ seed: 'terrain-unit-seed', resolution: 64 });
    const other = generateIslandTerrain({ seed: 'terrain-other-seed', resolution: 64 });

    expect(first.heightfield.heights).toEqual(second.heightfield.heights);
    expect(first.geometry.getAttribute('position').array).toEqual(second.geometry.getAttribute('position').array);
    expect(first.geometry.getAttribute('normal').array).toEqual(second.geometry.getAttribute('normal').array);
    expect(first.geometry.getAttribute('color').array).toEqual(second.geometry.getAttribute('color').array);
    expect(first.geometry.getIndex()?.array).toEqual(second.geometry.getIndex()?.array);
    expect(first.stats.vertexCount).toBe(65 * 65);
    expect(first.stats.triangleCount).toBe(64 * 64 * 2);

    let differingHeights = 0;
    for (let index = 0; index < first.heightfield.heights.length; index += 1) {
      if (Math.abs((first.heightfield.heights[index] ?? 0) - (other.heightfield.heights[index] ?? 0)) > 0.01) {
        differingHeights += 1;
      }
    }
    expect(differingHeights).toBeGreaterThan(500);
    first.geometry.dispose();
    second.geometry.dispose();
    other.geometry.dispose();
  });

  it('builds a finite heightmap with bilinear sampling and unit smooth normals', () => {
    const config = resolveTerrainConfig({ seed: 'heightfield-unit', resolution: 48 });
    const model = new IslandElevationModel(config);
    const heightfield = new TerrainHeightfield(config, (x, z) => model.sample(x, z));
    expect(heightfield.vertexCount).toBe(49 * 49);
    expect(heightfield.triangleCount).toBe(48 * 48 * 2);
    expect(Number.isFinite(heightfield.minHeight)).toBe(true);
    expect(Number.isFinite(heightfield.maxHeight)).toBe(true);
    expect(heightfield.minHeight).toBeLessThan(-3);
    expect(heightfield.maxHeight).toBeGreaterThan(8);
    expect(heightfield.sampleHeight(0, 0)).toBeCloseTo(heightfield.heights[24 * 49 + 24] ?? 0, 6);
    expect(Number.isFinite(heightfield.sampleHeight(12.3, -8.7))).toBe(true);
    expect(heightfield.sampleHeight(500, 500)).toBe(heightfield.sampleHeight(80, 80));

    const normal = new Vector3();
    for (const [x, z] of [[0, 0], [-12, -27], [-20, 1], [19, -9], [22, 12], [4, 27]]) {
      heightfield.sampleNormal(x, z, normal);
      expect(normal.length()).toBeCloseTo(1, 5);
      expect(normal.y).toBeGreaterThan(0);
      expect([normal.x, normal.y, normal.z].every(Number.isFinite)).toBe(true);
    }
  });

  it('produces valid indexed geometry with positions, normals, UVs, and vertex colors', () => {
    const result = generateIslandTerrain();
    const report = validateGeometry(result.geometry);
    expect(report.valid, report.issues.join('; ')).toBe(true);
    expect(report.attributes).toEqual(expect.arrayContaining(['color', 'normal', 'position', 'uv']));
    expect(report.hasNormals).toBe(true);
    expect(report.hasUvs).toBe(true);
    expect(report.finitePositions).toBe(true);
    expect(report.finiteNormals).toBe(true);
    expect(report.unitNormals).toBe(true);
    expect(report.finiteUvs).toBe(true);
    expect(report.unitRangeUvs).toBe(true);
    expect(report.validIndices).toBe(true);
    expect(report.vertexCount).toBe(25_921);
    expect(report.triangleCount).toBe(51_200);

    const index = result.geometry.getIndex();
    expect(index).not.toBeNull();
    expect(index?.count).toBe(51_200 * 3);
    const uv = result.geometry.getAttribute('uv');
    expect(uv.getX(0)).toBe(0);
    expect(uv.getY(0)).toBe(0);
    expect(uv.getX(uv.count - 1)).toBeCloseTo(1, 6);
    expect(uv.getY(uv.count - 1)).toBeCloseTo(1, 6);
    const color = result.geometry.getAttribute('color');
    for (let indexVertex = 0; indexVertex < color.count; indexVertex += 257) {
      expect(Number.isFinite(color.getX(indexVertex))).toBe(true);
      expect(color.getX(indexVertex)).toBeGreaterThanOrEqual(0);
      expect(color.getX(indexVertex)).toBeLessThanOrEqual(1);
    }

    expect(result.stats.width).toBe(160);
    expect(result.stats.depth).toBe(160);
    expect(result.stats.meshCount).toBe(2);
    expect(result.stats.waterMeshCount).toBe(1);
    expect(result.stats.terrainMeshCount).toBe(1);
    expect(result.stats.materialFamilyCount).toBe(7);
    expect(result.stats.renderMaterialCount).toBe(2);
    expect(result.stats.estimatedMemoryBytes).toBeGreaterThan(1_000_000);
    expect(result.stats.generationMs).toBeGreaterThan(0);
    expect(result.stats.maxHeight).toBeGreaterThan(12);
    expect(result.stats.minHeight).toBeLessThan(-3);
    result.geometry.dispose();
  });
});

describe('terrain material system', () => {
  it('defines all seven required material families and integrates a standard library material', () => {
    expect(TERRAIN_MATERIAL_IDS).toEqual([
      'grass',
      'meadowGrass',
      'forestGround',
      'sandyBeach',
      'rockyMountain',
      'cliff',
      'darkSoil',
    ]);
    expect(TERRAIN_MATERIAL_LIST).toHaveLength(7);
    for (const id of TERRAIN_MATERIAL_IDS) {
      const definition = TERRAIN_MATERIAL_DEFINITIONS[id];
      expect(definition.id).toBe(id);
      expect(definition.label.length).toBeGreaterThan(3);
      expect(definition.roughness).toBeGreaterThan(0.7);
      expect(definition.baseColor).toMatch(/^#[0-9a-f]{6}$/i);
    }

    const library = new MaterialLibrary();
    const terrain = library.getStandard('terrain.test', {
      color: '#ffffff',
      roughness: 0.88,
      vertexColors: true,
    });
    expect(library.getStandard('terrain.test', { color: '#000000' })).toBe(terrain);
    expect(terrain.vertexColors).toBe(true);
    expect(terrain.roughness).toBeCloseTo(0.88);
    expect(library.has('terrain.test')).toBe(true);
    expect(library.size).toBe(1);
    let disposals = 0;
    terrain.addEventListener('dispose', () => {
      disposals += 1;
    });
    library.dispose();
    library.dispose();
    expect(disposals).toBe(1);
    expect(library.size).toBe(0);
  });

  it('blends normalized family weights and representative regional colors', () => {
    const config = resolveTerrainConfig({ seed: 'materials-unit' });
    const model = new IslandElevationModel(config);
    const heightfield = new TerrainHeightfield(config, (x, z) => model.sample(x, z));
    const coast = sampleMaterialsAt(model, heightfield, 4, 27);
    const meadow = sampleMaterialsAt(model, heightfield, -20, 1);
    const woods = sampleMaterialsAt(model, heightfield, 19, -9);
    const peaks = sampleMaterialsAt(model, heightfield, -12, -27);
    const plateau = sampleMaterialsAt(model, heightfield, 22, 12);

    expect(dominantMaterial(coast.weights)).toBe('sandyBeach');
    expect(dominantMaterial(meadow.weights)).toBe('meadowGrass');
    expect(dominantMaterial(woods.weights)).toBe('forestGround');
    expect(dominantMaterial(peaks.weights)).toBe('rockyMountain');
    expect(dominantMaterial(plateau.weights)).toBe('meadowGrass');
    expect(plateau.color[2]).toBeGreaterThan(plateau.color[1]);

    for (const sample of [coast, meadow, woods, peaks, plateau]) {
      const values = TERRAIN_MATERIAL_IDS.map((id) => sample.weights[id]);
      expect(values.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
      expect(values.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 5);
      expect(sample.color.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
    }

    const target = new Float32Array(TERRAIN_MATERIAL_IDS.length);
    computeTerrainMaterialWeights(
      {
        x: 0,
        z: 0,
        height: 1.5,
        slope: 0,
        regionWeights: new Float32Array(REGION_IDS.length),
        patchNoise: 0.5,
        detailNoise: 0.5,
        ridgeNoise: 0.5,
      },
      target,
    );
    expect(target.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6);
    const color = evaluateTerrainMaterialColor({
      x: 0,
      z: 0,
      height: 1.5,
      slope: 0,
      regionWeights: new Float32Array(REGION_IDS.length),
      patchNoise: 0.5,
      detailNoise: 0.5,
      ridgeNoise: 0.5,
    });
    expect(color).toHaveLength(3);
    expect(color.every(Number.isFinite)).toBe(true);
  });
});

describe('island water and showcase lifecycle', () => {
  it('creates a stable indexed water surface with shore-depth attributes and shader controls', () => {
    const config = resolveTerrainConfig({ seed: 'water-unit', resolution: 48 });
    const model = new IslandElevationModel(config);
    const heightfield = new TerrainHeightfield(config, (x, z) => model.sample(x, z));
    const resources = new DisposalRegistry();
    const water = new IslandWater(config, heightfield, resources, { innerSegments: 24 });
    expect(water.root.children).toHaveLength(1);
    expect(water.innerMesh.name).toBe('IslandWater.Surface');
    const geometry = water.innerMesh.geometry;
    const report = validateGeometry(geometry, { normalTolerance: 2, uvTolerance: 0 });
    // Water normals are computed analytically in the shader; geometry keeps UV/position/index validity.
    expect(report.finitePositions).toBe(true);
    expect(report.finiteUvs).toBe(true);
    expect(report.unitRangeUvs).toBe(true);
    expect(report.validIndices).toBe(true);
    expect(geometry.getAttribute('aShore')).toBeDefined();
    const shore = geometry.getAttribute('aShore');
    let minShore = 1;
    let maxShore = 0;
    for (let index = 0; index < shore.count; index += 1) {
      const value = shore.getX(index);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      minShore = Math.min(minShore, value);
      maxShore = Math.max(maxShore, value);
    }
    expect(minShore).toBeLessThan(0.05);
    expect(maxShore).toBeGreaterThan(0.95);
    expect(water.triangleCount).toBe(24 * 24 * 2);
    expect(water.vertexCount).toBe(25 * 25);
    expect(water.material.uniforms.uDeepColor).toBeDefined();
    expect(water.material.uniforms.uSunDirection).toBeDefined();
    water.setTime(2.5);
    expect(water.material.uniforms.uTime?.value).toBe(2.5);
    resources.dispose();
    expect(resources.disposed).toBe(true);
  });

  it('builds, inspects, regenerates, and disposes the M4.1 island showcase', () => {
    const disposeSpy = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const world = new IslandTerrainWorld({ seed: 'island-world-unit' });
    const initial = world.getSnapshot();
    expect(initial.name).toBe('Aurora Isle — Procedural Island Foundation');
    expect(initial.seed).toBe('island-world-unit');
    expect(initial.revision).toBe(1);
    expect(initial.status).toBe('ready');
    expect(initial.vertexCount).toBe(25_921);
    expect(initial.triangleCount).toBe(51_200);
    expect(initial.waterVertexCount).toBe(113 * 113);
    expect(initial.waterTriangleCount).toBe(112 * 112 * 2);
    expect(initial.sceneTriangleCount).toBe(76_288);
    expect(initial.meshCount).toBe(2);
    expect(initial.materialFamilyCount).toBe(7);
    expect(initial.renderMaterialCount).toBe(2);
    expect(initial.regions).toHaveLength(6);
    expect(initial.activeView).toBe('three-quarter');
    expect(initial.regionOverlayVisible).toBe(false);
    expect(initial.regionOverlayRingCount).toBe(6);
    expect(initial.estimatedMemoryBytes).toBeGreaterThan(2_000_000);
    expect(initial.generationMs).toBeGreaterThan(0);
    expect(world.scene.getObjectByName('Island.Terrain')).toBeDefined();
    expect(world.scene.getObjectByName('IslandWater.Surface')).toBeDefined();
    expect(world.scene.getObjectByName('Island.RegionOverlay')).toBeDefined();
    expect(world.scene.getObjectByName('Island.Light.Sun')).toBeDefined();

    expect(world.setView('coastline').activeView).toBe('coastline');
    expect(world.setRegionOverlayVisible(true).regionOverlayVisible).toBe(true);
    expect(world.scene.getObjectByName('Island.RegionOverlay')?.visible).toBe(true);

    const regenerated = world.regenerate('island-world-second');
    expect(regenerated.revision).toBe(2);
    expect(regenerated.seed).toBe('island-world-second');
    expect(regenerated.activeView).toBe('coastline');
    expect(regenerated.regionOverlayVisible).toBe(false);
    expect(regenerated.vertexCount).toBe(initial.vertexCount);

    expect(() => world.regenerate('')).toThrow(RangeError);
    expect(world.getSnapshot().seed).toBe('island-world-second');
    expect(world.getSnapshot().revision).toBe(2);

    const callsBefore = disposeSpy.mock.calls.length;
    world.dispose();
    world.dispose();
    expect(disposeSpy.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(world.scene.children).toHaveLength(0);
    disposeSpy.mockRestore();
  });
});
