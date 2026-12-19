import { describe, expect, it } from 'vitest';
import { cozyCottageAsset, validateCottageConfig } from '../../src/buildings/cozyCottage';
import { gardenGreenhouseAsset, validateGreenhouseConfig } from '../../src/buildings/gardenGreenhouse';
import { gardenShelterAsset, validateShelterConfig } from '../../src/buildings/gardenShelter';
import { smallShopAsset, validateShopConfig } from '../../src/buildings/smallShop';
import type { ProceduralAsset } from '../../src/procedural/defineProceduralAsset';
import { validateAssetInstance } from '../../src/procedural/validateAsset';
import { geometryDigest } from './assetTestUtils';

function verifyBuilding<TConfig extends object>(
  asset: ProceduralAsset<TConfig>,
  expectedKind: string,
  minimumTriangles: number,
): void {
  const first = asset.create({}, { seed: 'building-stability-seed' });
  const second = asset.create({}, { seed: 'building-stability-seed' });
  const variant = asset.create({}, { seed: 'building-alternate-seed' });

  expect(first.metadata.kind).toBe(expectedKind);
  expect(first.metadata.meshCount).toBeGreaterThan(5);
  expect(first.metadata.triangleCount).toBeGreaterThan(minimumTriangles);
  expect(first.metadata.materialCount).toBeGreaterThan(6);
  expect(first.metadata.geometryCount).toBe(first.metadata.meshCount);
  expect(first.metadata.meshCount).toBeGreaterThanOrEqual(first.metadata.materialCount);
  expect(geometryDigest(first.root)).toBe(geometryDigest(second.root));
  expect(first.metadata.triangleCount).toBe(second.metadata.triangleCount);
  expect(first.bounds.min.y).toBeGreaterThanOrEqual(-0.05);
  expect(first.bounds.max.y).toBeGreaterThan(2.5);
  expect(first.bounds.max.x - first.bounds.min.x).toBeGreaterThan(3);
  expect(geometryDigest(variant.root)).not.toBe(geometryDigest(first.root));

  const validation = validateAssetInstance(first);
  expect(validation.valid).toBe(true);
  expect(validation.issues).toEqual([]);
  expect(validation.materialCount).toBe(first.metadata.materialCount);
  first.dispose();
  first.dispose();
  second.dispose();
  variant.dispose();
}

describe('M1 building generator family', () => {
  it('generates deterministic, seed-varied cozy cottages', () => {
    verifyBuilding(cozyCottageAsset, 'building.cozy-cottage', 8_000);
    expect(() => cozyCottageAsset.create({ width: 1 })).toThrow(RangeError);
    expect(() => cozyCottageAsset.create({ windowCount: 9 })).toThrow(RangeError);
    expect(() => cozyCottageAsset.create({ doorWidth: 4 })).toThrow(RangeError);
    expect(() => validateCottageConfig({ ...cozyCottageAsset.defaultConfig, roofFlutes: 1.5 })).toThrow(RangeError);
  });

  it('generates deterministic, seed-varied small shops', () => {
    verifyBuilding(smallShopAsset, 'building.small-shop', 10_000);
    expect(() => smallShopAsset.create({ awningStripes: 1 })).toThrow(RangeError);
    expect(() => smallShopAsset.create({ wallHeight: 1 })).toThrow(RangeError);
    expect(() => smallShopAsset.create({ awningY: 3 })).toThrow(RangeError);
    expect(() => validateShopConfig({ ...smallShopAsset.defaultConfig, doorHeight: 0.2 })).toThrow(RangeError);
  });

  it('generates deterministic, seed-varied glass garden greenhouses', () => {
    verifyBuilding(gardenGreenhouseAsset, 'building.garden-greenhouse', 10_000);
    expect(() => gardenGreenhouseAsset.create({ ribCount: 1 })).toThrow(RangeError);
    expect(() => gardenGreenhouseAsset.create({ doorHeight: 2 })).toThrow(RangeError);
    expect(() => gardenGreenhouseAsset.create({ sideWindowCount: 3 })).toThrow(RangeError);
    expect(() =>
      validateGreenhouseConfig({ ...gardenGreenhouseAsset.defaultConfig, ribRadius: 0 }),
    ).toThrow(RangeError);
  });

  it('generates deterministic, seed-varied decorative garden shelters', () => {
    verifyBuilding(gardenShelterAsset, 'building.garden-shelter', 6_000);
    expect(() => gardenShelterAsset.create({ postCount: 3 })).toThrow(RangeError);
    expect(() => gardenShelterAsset.create({ radius: 0.2 })).toThrow(RangeError);
    expect(() => gardenShelterAsset.create({ roofFlutes: 1.2 })).toThrow(RangeError);
    expect(() => validateShelterConfig({ ...gardenShelterAsset.defaultConfig, platformHeight: 2 })).toThrow(
      RangeError,
    );
  });

  it('supports reusable parameter overrides and produces coherent bounds', () => {
    const compact = cozyCottageAsset.create({
      width: 2.8,
      depth: 2.4,
      windowCount: 2,
      planterBoxes: false,
    });
    const standard = cozyCottageAsset.create();
    expect(compact.metadata.triangleCount).toBeLessThan(standard.metadata.triangleCount);
    expect(compact.bounds.max.x - compact.bounds.min.x).toBeLessThan(
      standard.bounds.max.x - standard.bounds.min.x,
    );
    expect(validateAssetInstance(compact).valid).toBe(true);
    compact.dispose();
    standard.dispose();
  });
});
