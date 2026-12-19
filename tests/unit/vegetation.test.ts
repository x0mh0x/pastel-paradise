import { describe, expect, it } from 'vitest';
import type { ProceduralAsset } from '../../src/procedural/defineProceduralAsset';
import { validateAssetInstance } from '../../src/procedural/validateAsset';
import { BUSH_PALETTES, bushAsset } from '../../src/vegetation/bush';
import {
  decorativeFoliageAsset,
  FOLIAGE_PALETTES,
} from '../../src/vegetation/decorativeFoliage';
import { FLOWER_PALETTES, flowerAsset } from '../../src/vegetation/flower';
import { GROUND_PLANT_PALETTES, groundPlantAsset } from '../../src/vegetation/groundPlant';
import { stylizedTreeAsset, TREE_PALETTES } from '../../src/vegetation/stylizedTree';
import { geometryDigest } from './assetTestUtils';

function verifyVegetation<TConfig extends object>(
  asset: ProceduralAsset<TConfig>,
  expectedKind: string,
  minimumTriangles: number,
): void {
  const first = asset.create({}, { seed: 'botanical-stability-seed' });
  const second = asset.create({}, { seed: 'botanical-stability-seed' });
  const variant = asset.create({}, { seed: 'botanical-alternate-seed' });

  expect(first.metadata.kind).toBe(expectedKind);
  expect(first.metadata.meshCount).toBeGreaterThanOrEqual(1);
  expect(first.metadata.triangleCount).toBeGreaterThan(minimumTriangles);
  expect(first.metadata.materialCount).toBeGreaterThanOrEqual(1);
  expect(first.metadata.geometryCount).toBe(first.metadata.meshCount);
  expect(geometryDigest(first.root)).toBe(geometryDigest(second.root));
  expect(first.metadata.vertexCount).toBe(second.metadata.vertexCount);
  expect(first.metadata.triangleCount).toBe(second.metadata.triangleCount);
  expect(first.bounds.min.y).toBeGreaterThan(-0.25);
  expect(first.bounds.max.y).toBeGreaterThan(0.3);
  expect(first.bounds.max.x - first.bounds.min.x).toBeGreaterThan(0.1);
  expect(first.bounds.max.z - first.bounds.min.z).toBeGreaterThan(0.1);
  expect(geometryDigest(variant.root)).not.toBe(geometryDigest(first.root));

  const validation = validateAssetInstance(first);
  expect(validation.valid).toBe(true);
  expect(validation.issues).toEqual([]);
  first.dispose();
  first.dispose();
  second.dispose();
  variant.dispose();
}

describe('M1 vegetation generator family', () => {
  it('generates deterministic stylized trees with organic branch and canopy variation', () => {
    verifyVegetation(stylizedTreeAsset, 'vegetation.stylized-tree', 4_000);
    expect(() => stylizedTreeAsset.create({ height: 0.2 })).toThrow(RangeError);
    expect(() => stylizedTreeAsset.create({ branchDepth: 0 })).toThrow(RangeError);
    expect(() => stylizedTreeAsset.create({ childrenMin: 4, childrenMax: 2 })).toThrow(RangeError);
    expect(() => stylizedTreeAsset.create({ blossomDensity: -1 })).toThrow(RangeError);
  });

  it('produces distinct tree silhouettes across styles and palettes', () => {
    const cloud = stylizedTreeAsset.create({ style: 'cloud', palette: TREE_PALETTES.mint }, { seed: 'tree-style' });
    const blossom = stylizedTreeAsset.create(
      { style: 'blossom', palette: TREE_PALETTES.blossom, canopyRadius: 1.05, blossomDensity: 0.7 },
      { seed: 'tree-style' },
    );
    const pom = stylizedTreeAsset.create(
      { style: 'pom', palette: TREE_PALETTES.apricot, canopyRadius: 0.98 },
      { seed: 'tree-style' },
    );
    const digests = new Set([geometryDigest(cloud.root), geometryDigest(blossom.root), geometryDigest(pom.root)]);
    expect(digests.size).toBe(3);
    expect(validateAssetInstance(cloud).valid).toBe(true);
    expect(validateAssetInstance(blossom).valid).toBe(true);
    expect(validateAssetInstance(pom).valid).toBe(true);
    cloud.dispose();
    blossom.dispose();
    pom.dispose();
  });

  it('generates deterministic flowering bushes with reusable foliage geometry', () => {
    verifyVegetation(bushAsset, 'vegetation.bush', 2_000);
    expect(() => bushAsset.create({ puffCount: 2 })).toThrow(RangeError);
    expect(() => bushAsset.create({ stems: 2 })).toThrow(RangeError);
    expect(() => bushAsset.create({ radius: 0 })).toThrow(RangeError);
    const berry = bushAsset.create({ style: 'berry', palette: BUSH_PALETTES.berry }, { seed: 'bush-style' });
    const leafy = bushAsset.create({ style: 'leafy', palette: BUSH_PALETTES.meadow }, { seed: 'bush-style' });
    expect(geometryDigest(berry.root)).not.toBe(geometryDigest(leafy.root));
    expect(validateAssetInstance(berry).valid).toBe(true);
    expect(validateAssetInstance(leafy).valid).toBe(true);
    berry.dispose();
    leafy.dispose();
  });

  it('generates deterministic daisy, tulip, and pom flower styles', () => {
    verifyVegetation(flowerAsset, 'vegetation.flower', 1_500);
    expect(() => flowerAsset.create({ petalCount: 4 })).toThrow(RangeError);
    expect(() => flowerAsset.create({ height: 0 })).toThrow(RangeError);
    expect(() => flowerAsset.create({ bloomRadius: 2 })).toThrow(RangeError);
    const daisy = flowerAsset.create(
      { style: 'daisy', palette: FLOWER_PALETTES.rose },
      { seed: 'flower-style' },
    );
    const tulip = flowerAsset.create(
      { style: 'tulip', palette: FLOWER_PALETTES.lavender, petalCount: 8 },
      { seed: 'flower-style' },
    );
    const pom = flowerAsset.create(
      { style: 'pom', palette: FLOWER_PALETTES.butter, petalCount: 12 },
      { seed: 'flower-style' },
    );
    expect(new Set([geometryDigest(daisy.root), geometryDigest(tulip.root), geometryDigest(pom.root)]).size).toBe(3);
    for (const flower of [daisy, tulip, pom]) {
      expect(validateAssetInstance(flower).valid).toBe(true);
      flower.dispose();
    }
  });

  it('generates grass tufts and ruffled fern rosettes', () => {
    verifyVegetation(groundPlantAsset, 'vegetation.ground-plant', 400);
    expect(() => groundPlantAsset.create({ bladeCount: 2 })).toThrow(RangeError);
    expect(() => groundPlantAsset.create({ height: 0 })).toThrow(RangeError);
    const grass = groundPlantAsset.create(
      { style: 'grass', palette: GROUND_PLANT_PALETTES.grass },
      { seed: 'ground-style' },
    );
    const fern = groundPlantAsset.create(
      { style: 'fern', palette: GROUND_PLANT_PALETTES.fern, bladeCount: 8 },
      { seed: 'ground-style' },
    );
    expect(geometryDigest(grass.root)).not.toBe(geometryDigest(fern.root));
    expect(validateAssetInstance(grass).valid).toBe(true);
    expect(validateAssetInstance(fern).valid).toBe(true);
    grass.dispose();
    fern.dispose();
  });

  it('generates potted decorative ribbon-palm and hosta foliage', () => {
    verifyVegetation(decorativeFoliageAsset, 'vegetation.decorative-foliage', 4_000);
    expect(() => decorativeFoliageAsset.create({ frondCount: 4 })).toThrow(RangeError);
    expect(() => decorativeFoliageAsset.create({ potRadius: 0.1 })).toThrow(RangeError);
    expect(() => decorativeFoliageAsset.create({ leafWidth: 0 })).toThrow(RangeError);
    const palm = decorativeFoliageAsset.create(
      { style: 'ribbon-palm', palette: FOLIAGE_PALETTES.roseMint },
      { seed: 'foliage-style' },
    );
    const hosta = decorativeFoliageAsset.create(
      { style: 'hosta', palette: FOLIAGE_PALETTES.skyBlue, frondCount: 11, height: 0.76, leafWidth: 0.17 },
      { seed: 'foliage-style' },
    );
    expect(geometryDigest(palm.root)).not.toBe(geometryDigest(hosta.root));
    expect(validateAssetInstance(palm).valid).toBe(true);
    expect(validateAssetInstance(hosta).valid).toBe(true);
    palm.dispose();
    hosta.dispose();
  });
});
