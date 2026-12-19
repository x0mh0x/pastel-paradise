import { InstancedMesh, Vector3 } from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  biomeRockAsset,
  coastalPalmAsset,
  coralFormationAsset,
  driftwoodAsset,
  luminousFloraAsset,
  mushroomClusterAsset,
  wildflowerClusterAsset,
} from '../../src/biomes/assets';
import { BIOME_DENSITY_PRESET_MAP, BIOME_TEMPLATES } from '../../src/biomes/biomeConfig';
import { generateBiomeDressing } from '../../src/biomes/BiomeGenerator';
import {
  estimateShoreDistance,
  findExclusionZone,
  rejectionReasonForCandidate,
} from '../../src/biomes/BiomePlacement';
import {
  BIOME_EXCLUSION_ZONES,
  BIOME_REGION_PROFILES,
  BIOME_SPECIES,
} from '../../src/biomes/biomeProfiles';
import { scatterBiomeDressing } from '../../src/biomes/BiomeScatter';
import { validateBiomePlacements } from '../../src/biomes/BiomeValidation';
import {
  BIOME_CATEGORIES,
  BIOME_DENSITY_PRESETS,
  type BiomePlacement,
  type BiomePlacementCandidate,
  type BiomePlacementContext,
} from '../../src/biomes/biomeTypes';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { REGION_IDS } from '../../src/data/regions';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { validateAssetInstance } from '../../src/procedural/validateAsset';
import { generateIslandTerrain } from '../../src/terrain/TerrainGenerator';
import { hashToUint32 } from '../../src/utilities/SeededRandom';
import { IslandTerrainWorld } from '../../src/world/IslandTerrainWorld';
import { geometryDigest } from './assetTestUtils';

let terrain: ReturnType<typeof generateIslandTerrain>;
let context: BiomePlacementContext;
let templateMap: Map<string, (typeof BIOME_TEMPLATES)[number]>;
let defaultScatter: ReturnType<typeof scatterBiomeDressing>;

beforeAll(() => {
  terrain = generateIslandTerrain();
  templateMap = new Map(BIOME_TEMPLATES.map((template) => [template.id, template]));
  context = {
    seed: terrain.stats.seed,
    heightfield: terrain.heightfield,
    exclusions: BIOME_EXCLUSION_ZONES,
    noiseSeed: hashToUint32(`${terrain.stats.seed}:biome-field`) % 100_003,
  };
  defaultScatter = scatterBiomeDressing(BIOME_SPECIES, templateMap, context, 1);
});

afterAll(() => {
  terrain.geometry.dispose();
});

describe('biome asset inventory and profiles', () => {
  it('defines valid deterministic new biome-specific procedural assets', () => {
    const cases = [
      [biomeRockAsset, 'biome.natural-rock'],
      [mushroomClusterAsset, 'biome.mushroom-cluster'],
      [coastalPalmAsset, 'biome.coastal-palm'],
      [driftwoodAsset, 'biome.driftwood'],
      [coralFormationAsset, 'biome.coral-formation'],
      [wildflowerClusterAsset, 'biome.wildflower-cluster'],
      [luminousFloraAsset, 'biome.luminous-flora'],
    ] as const;
    for (const [asset, kind] of cases) {
      const first = asset.create({}, { seed: 'biome-asset-stability' });
      const second = asset.create({}, { seed: 'biome-asset-stability' });
      expect(first.metadata.kind).toBe(kind);
      expect(first.metadata.triangleCount).toBeGreaterThan(100);
      expect(first.metadata.triangleCount).toBeLessThan(12_000);
      expect(first.metadata.meshCount).toBeLessThanOrEqual(3);
      expect(geometryDigest(first.root)).toBe(geometryDigest(second.root));
      const validation = validateAssetInstance(first);
      expect(validation.valid, validation.issues.map((issue) => `${issue.mesh}: ${issue.issue}`).join('; ')).toBe(true);
      first.dispose();
      second.dispose();
    }
    expect(() => biomeRockAsset.create({ size: 0 })).toThrow(RangeError);
    expect(() => mushroomClusterAsset.create({ count: 0 })).toThrow(RangeError);
    expect(() => coastalPalmAsset.create({ frondCount: 2 })).toThrow(RangeError);
    expect(() => coralFormationAsset.create({ fingers: 1 })).toThrow(RangeError);
    expect(() => luminousFloraAsset.create({ emissiveIntensity: 2 })).toThrow(RangeError);
  });

  it('registers unique templates and six region-specific dressing profiles', () => {
    expect(BIOME_TEMPLATES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(BIOME_TEMPLATES.map((template) => template.id)).size).toBe(BIOME_TEMPLATES.length);
    for (const template of BIOME_TEMPLATES) {
      expect(template.label.length).toBeGreaterThan(3);
      expect(BIOME_CATEGORIES).toContain(template.category);
      expect(['vegetation', 'natural-decoration']).toContain(template.layer);
    }
    expect(BIOME_REGION_PROFILES.map((profile) => profile.regionId)).toEqual([...REGION_IDS]);
    const speciesIds = new Set(BIOME_SPECIES.map((species) => species.id));
    for (const profile of BIOME_REGION_PROFILES) {
      expect(profile.speciesIds.length).toBeGreaterThanOrEqual(5);
      expect(profile.signatureSpeciesIds.length).toBeGreaterThanOrEqual(3);
      expect(profile.character.length).toBeGreaterThan(40);
      for (const id of [...profile.speciesIds, ...profile.signatureSpeciesIds]) {
        expect(speciesIds, `missing species ${id}`).toContain(id);
      }
    }
    for (const species of BIOME_SPECIES) {
      const template = templateMap.get(species.templateId);
      expect(template, `missing template for ${species.id}`).toBeDefined();
      expect(template?.category).toBe(species.category);
      expect(template?.layer).toBe(species.layer);
      expect(species.count).toBeGreaterThan(0);
      expect(species.minSpacing).toBeGreaterThan(0);
      expect(species.maxSlope).toBeGreaterThan(0);
      expect(species.minElevation).toBeGreaterThanOrEqual(terrain.stats.seaLevel);
      expect(species.minShoreDistance).toBeGreaterThanOrEqual(0);
    }
    expect(BIOME_DENSITY_PRESETS).toEqual(['light', 'balanced', 'lush']);
    expect(BIOME_DENSITY_PRESET_MAP.light.multiplier).toBeLessThan(1);
    expect(BIOME_DENSITY_PRESET_MAP.lush.multiplier).toBeGreaterThan(1);
  });
});

describe('deterministic biome scatter and placement rules', () => {
  it('is deterministic for a seed and changes coherently for another seed', () => {
    const repeated = scatterBiomeDressing(BIOME_SPECIES, templateMap, context, 1);
    expect(repeated.placements).toEqual(defaultScatter.placements);
    expect(repeated.attempted).toBe(defaultScatter.attempted);
    const alternateContext: BiomePlacementContext = {
      ...context,
      seed: 'biome-alternate-seed',
      noiseSeed: hashToUint32('biome-alternate-seed:biome-field') % 100_003,
    };
    const alternate = scatterBiomeDressing(BIOME_SPECIES, templateMap, alternateContext, 1);
    expect(alternate.placements.length).toBeGreaterThan(180);
    expect(alternate.placements.length).toBeLessThanOrEqual(defaultScatter.placements.length);
    const unchanged = alternate.placements.filter((placement, index) => {
      const original = defaultScatter.placements[index];
      return original && Math.abs(placement.x - original.x) < 1e-6 && Math.abs(placement.z - original.z) < 1e-6;
    }).length;
    expect(unchanged).toBeLessThan(10);
  });

  it('validates grounding, slope, elevation, shoreline, spacing, region membership, and clearings', () => {
    const issues = validateBiomePlacements(defaultScatter.placements, {
      heightfield: terrain.heightfield,
      species: BIOME_SPECIES,
      templates: BIOME_TEMPLATES,
      exclusions: BIOME_EXCLUSION_ZONES,
    });
    expect(issues).toEqual([]);
    expect(defaultScatter.placements.length).toBe(235);
    const speciesMap = new Map(BIOME_SPECIES.map((species) => [species.id, species]));
    for (const placement of defaultScatter.placements) {
      const species = speciesMap.get(placement.speciesId);
      const template = templateMap.get(placement.templateId);
      expect(species).toBeDefined();
      expect(template).toBeDefined();
      if (!species || !template) continue;
      const terrainHeight = terrain.heightfield.sampleHeight(placement.x, placement.z);
      expect(placement.y).toBeCloseTo(terrainHeight + template.groundOffset * placement.scale, 4);
      expect(Math.abs(placement.y - terrainHeight)).toBeLessThanOrEqual(0.32);
      const normal = terrain.heightfield.sampleNormal(placement.x, placement.z);
      expect(1 - normal.y).toBeLessThanOrEqual(species.maxSlope + 0.025);
      expect(placement.terrainHeight).toBeGreaterThanOrEqual(species.minElevation - 0.025);
      expect(placement.terrainHeight).toBeLessThanOrEqual(species.maxElevation + 0.025);
      expect(placement.shoreDistance).toBeGreaterThanOrEqual(species.minShoreDistance - 0.025);
      if (species.maxShoreDistance !== undefined) {
        expect(placement.shoreDistance).toBeLessThanOrEqual(species.maxShoreDistance + 0.025);
      }
      expect(findExclusionZone(placement.x, placement.z, species.category, species.layer, BIOME_EXCLUSION_ZONES)).toBeNull();
      if (placement.regionId === 'coral-coast') {
        expect(placement.terrainHeight).toBeGreaterThan(terrain.stats.seaLevel);
      }
    }

    // Shared spacing groups never violate the stronger of their two radii.
    const groups = new Map<string, BiomePlacement[]>();
    for (const placement of defaultScatter.placements) {
      const group = groups.get(placement.spacingGroup) ?? [];
      for (const other of group) {
        const minimum = Math.max(placement.spacing, other.spacing);
        expect(Math.hypot(placement.x - other.x, placement.z - other.z)).toBeGreaterThanOrEqual(minimum - 0.025);
      }
      group.push(placement);
      groups.set(placement.spacingGroup, group);
    }
  });

  it('gives every region its intended species mix and keeps coast plants on dry land', () => {
    const countByRegion = Object.fromEntries(REGION_IDS.map((id) => [id, 0])) as Record<string, number>;
    for (const placement of defaultScatter.placements) countByRegion[placement.regionId] = (countByRegion[placement.regionId] ?? 0) + 1;
    for (const regionId of REGION_IDS) expect(countByRegion[regionId]).toBeGreaterThan(20);

    const has = (regionId: string, category: string): boolean =>
      defaultScatter.placements.some((placement) => placement.regionId === regionId && placement.category === category);
    expect(has('welcome-village', 'tree')).toBe(true);
    expect(has('welcome-village', 'flower')).toBe(true);
    expect(has('blossom-meadows', 'flower')).toBe(true);
    expect(has('blossom-meadows', 'tree')).toBe(true);
    expect(has('whispering-woods', 'fern')).toBe(true);
    expect(has('whispering-woods', 'mushroom')).toBe(true);
    expect(has('coral-coast', 'palm')).toBe(true);
    expect(has('coral-coast', 'driftwood')).toBe(true);
    expect(has('coral-coast', 'coral')).toBe(true);
    expect(has('cloudberry-peaks', 'rock')).toBe(true);
    expect(has('cloudberry-peaks', 'flower')).toBe(true);
    expect(has('starlight-gardens', 'luminous')).toBe(true);
    expect(has('starlight-gardens', 'tree')).toBe(true);
    const coastPlacements = defaultScatter.placements.filter((placement) => placement.regionId === 'coral-coast');
    expect(coastPlacements.every((placement) => placement.terrainHeight > terrain.stats.seaLevel)).toBe(true);
    expect(coastPlacements.filter((placement) => placement.category === 'palm').every((placement) => placement.shoreDistance >= 1.4)).toBe(true);
  });

  it('rejects candidates for slope, elevation, shoreline, density, and exclusion rules', () => {
    const palm = BIOME_SPECIES.find((species) => species.id === 'coast-palm');
    expect(palm).toBeDefined();
    if (!palm) return;
    const base: BiomePlacementCandidate = {
      x: 4,
      z: 27,
      height: 0.8,
      normal: new Vector3(0, 0.99, 0),
      slope: 0.01,
      shoreDistance: 3,
      regionWeight: 1,
      densityNoise: 0.9,
    };
    expect(rejectionReasonForCandidate(palm, base, [])).toBeNull();
    expect(rejectionReasonForCandidate(palm, { ...base, slope: palm.maxSlope + 0.1 }, [])).toBe('slope');
    expect(rejectionReasonForCandidate(palm, { ...base, height: 0 }, [])).toBe('elevation');
    expect(rejectionReasonForCandidate(palm, { ...base, height: 3 }, [])).toBe('elevation');
    expect(rejectionReasonForCandidate(palm, { ...base, shoreDistance: 0.2 }, [])).toBe('shoreline-min');
    expect(rejectionReasonForCandidate(palm, { ...base, shoreDistance: 10 }, [])).toBe('shoreline-max');
    expect(rejectionReasonForCandidate(palm, { ...base, densityNoise: 0.01 }, [])).toBe('density-field');
    expect(
      rejectionReasonForCandidate(palm, { ...base, x: 0, z: 0 }, [
        { id: 'test-clearing', label: 'Test clearing', center: { x: 0, z: 0 }, radius: 2 },
      ]),
    ).toBe('exclusion-zone');
    expect(rejectionReasonForCandidate(palm, { ...base, regionWeight: 0 }, [])).toBe('region-weight');

    expect(estimateShoreDistance(terrain.heightfield, 70, 70)).toBeLessThan(0);
    expect(estimateShoreDistance(terrain.heightfield, 0, 0)).toBeGreaterThanOrEqual(8);
    expect(estimateShoreDistance(terrain.heightfield, 4, 27)).toBeGreaterThan(0);
  });
});

describe('biome instancing, regeneration, and disposal', () => {
  it('creates compact instanced batches with deterministic statistics and disposal', () => {
    const materials = new MaterialLibrary();
    const resources = new DisposalRegistry();
    const first = generateBiomeDressing({
      seed: terrain.stats.seed,
      heightfield: terrain.heightfield,
      materials,
      resources,
    });
    expect(first.stats.instanceCount).toBe(235);
    expect(first.stats.vegetationInstanceCount).toBe(182);
    expect(first.stats.naturalDecorationInstanceCount).toBe(53);
    expect(first.stats.drawCalls).toBe(82);
    expect(first.stats.uniqueGeometryCount).toBe(82);
    expect(first.stats.triangleCount).toBe(275_984);
    expect(first.stats.estimatedMemoryBytes).toBeGreaterThan(5_000_000);
    expect(first.stats.generationMs).toBeGreaterThan(0);
    expect(first.stats.regionCounts['blossom-meadows']).toBeGreaterThan(first.stats.regionCounts['starlight-gardens']);
    expect(first.stats.categoryCounts.tree).toBe(26);
    expect(first.stats.categoryCounts.luminous).toBe(8);

    const instancedMeshes: InstancedMesh[] = [];
    first.root.traverse((object) => {
      if (object instanceof InstancedMesh) instancedMeshes.push(object);
    });
    expect(instancedMeshes).toHaveLength(first.stats.drawCalls);
    for (const instanced of instancedMeshes) {
      expect(instanced.count).toBeGreaterThan(0);
      expect(instanced.instanceMatrix.count).toBe(instanced.count);
      expect(instanced.instanceColor?.count ?? instanced.count).toBe(instanced.count);
      expect(instanced.frustumCulled).toBe(false);
    }
    expect(first.vegetationRoot.children.length).toBeGreaterThan(0);
    expect(first.decorationRoot.children.length).toBeGreaterThan(0);

    const secondMaterials = new MaterialLibrary();
    const secondResources = new DisposalRegistry();
    const second = generateBiomeDressing({
      seed: terrain.stats.seed,
      heightfield: terrain.heightfield,
      materials: secondMaterials,
      resources: secondResources,
    });
    expect(second.stats.instanceCount).toBe(first.stats.instanceCount);
    expect(second.stats.drawCalls).toBe(first.stats.drawCalls);
    expect(second.stats.triangleCount).toBe(first.stats.triangleCount);
    expect(second.stats.templates.map((entry) => [entry.id, entry.instanceCount])).toEqual(
      first.stats.templates.map((entry) => [entry.id, entry.instanceCount]),
    );

    first.dispose();
    first.dispose();
    resources.dispose();
    materials.dispose();
    expect(resources.disposed).toBe(true);
    expect(materials.size).toBe(0);
    second.dispose();
    secondResources.dispose();
    secondMaterials.dispose();
  });

  it('integrates visibility, density presets, seed regeneration, and teardown in the island world', () => {
    const disposeSpy = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const world = new IslandTerrainWorld({ seed: 'biome-world-unit', biomeDensity: 'balanced' });
    const initial = world.getSnapshot();
    expect(initial.biome.visible).toBe(true);
    expect(initial.biome.vegetationVisible).toBe(true);
    expect(initial.biome.naturalDecorationVisible).toBe(true);
    expect(initial.biome.densityPreset).toBe('balanced');
    expect(initial.biome.instanceCount).toBeGreaterThan(180);
    expect(initial.totalSceneTriangleCount).toBe(initial.sceneTriangleCount + initial.biome.triangleCount);
    expect(initial.totalMeshCount).toBe(initial.meshCount + initial.biome.drawCalls);
    expect(initial.totalEstimatedMemoryBytes).toBeGreaterThan(initial.estimatedMemoryBytes);
    expect(world.scene.getObjectByName('Island.BiomeDressing')).toBeDefined();

    const hiddenBiome = world.setBiomeVisibility(false);
    expect(hiddenBiome.biome.visible).toBe(false);
    expect(world.scene.getObjectByName('Island.BiomeDressing')?.visible).toBe(false);
    const hiddenVegetation = world.setVegetationVisibility(false);
    expect(hiddenVegetation.biome.vegetationVisible).toBe(false);
    expect(world.scene.getObjectByName('Biome.Vegetation')?.visible).toBe(false);
    const hiddenDecor = world.setNaturalDecorationVisibility(false);
    expect(hiddenDecor.biome.naturalDecorationVisible).toBe(false);
    expect(world.scene.getObjectByName('Biome.NaturalDecoration')?.visible).toBe(false);
    world.setBiomeVisibility(true);
    expect(world.scene.getObjectByName('Island.BiomeDressing')?.visible).toBe(true);
    expect(world.scene.getObjectByName('Biome.Vegetation')?.visible).toBe(false);

    const balancedCount = world.getSnapshot().biome.instanceCount;
    const lush = world.setBiomeDensity('lush');
    expect(lush.biome.densityPreset).toBe('lush');
    expect(lush.biome.densityMultiplier).toBeCloseTo(1.28);
    expect(lush.biome.instanceCount).toBeGreaterThanOrEqual(balancedCount);
    expect(lush.biome.visible).toBe(true);
    expect(lush.biome.vegetationVisible).toBe(false);
    expect(world.scene.getObjectByName('Biome.Vegetation')?.visible).toBe(false);
    const light = world.setBiomeDensity('light');
    expect(light.biome.densityPreset).toBe('light');
    expect(light.biome.instanceCount).toBeLessThanOrEqual(balancedCount);
    expect(() => world.setBiomeDensity('unknown' as 'balanced')).toThrow(RangeError);

    const regenerated = world.regenerate('biome-world-second');
    expect(regenerated.revision).toBe(2);
    expect(regenerated.seed).toBe('biome-world-second');
    expect(regenerated.biome.seed).toBe('biome-world-second');
    expect(regenerated.biome.instanceCount).toBeGreaterThan(120);
    expect(regenerated.biome.regionCounts['welcome-village']).toBeGreaterThan(0);
    expect(() => world.regenerate('')).toThrow(RangeError);
    expect(world.getSnapshot().seed).toBe('biome-world-second');

    const before = disposeSpy.mock.calls.length;
    world.dispose();
    world.dispose();
    expect(disposeSpy.mock.calls.length).toBeGreaterThan(before);
    expect(world.scene.children).toHaveLength(0);
    disposeSpy.mockRestore();
  });
});
