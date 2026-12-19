import { afterEach, describe, expect, it, vi } from 'vitest';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { AssetGardenWorld, DEFAULT_GARDEN_SEED } from '../../src/world/AssetGardenWorld';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('M1 asset validation garden', () => {
  it('generates every asset family successfully with complete metadata and validation status', () => {
    const world = new AssetGardenWorld('garden-test-seed');
    const snapshot = world.getSnapshot();
    expect(snapshot.seed).toBe('garden-test-seed');
    expect(snapshot.revision).toBe(1);
    expect(snapshot.assets).toHaveLength(26);
    expect(snapshot.totalMeshes).toBeGreaterThan(100);
    expect(snapshot.totalTriangles).toBeGreaterThan(100_000);
    expect(snapshot.totalVertices).toBeGreaterThan(250_000);
    expect(snapshot.totalMaterialKeys).toBeGreaterThan(80);
    expect(snapshot.totalMaterialKeys).toBeLessThan(
      snapshot.assets.reduce((sum, asset) => sum + asset.materialCount, 0),
    );
    expect(snapshot.totalGeometryCount).toBe(
      snapshot.assets.reduce((sum, asset) => sum + asset.geometryCount, 0),
    );
    expect(snapshot.materialPresets).toContain('glass');
    expect(snapshot.materialPresets).toContain('decorativeMetal');
    expect(snapshot.geometryExamples).toHaveLength(6);
    expect(snapshot.totalGenerationMs).toBeGreaterThan(0);
    expect(snapshot.totalGenerationMs).toBeLessThan(10_000);
    console.info(
      `[Garden benchmark] ${snapshot.assets.length} assets, ${snapshot.totalMeshes} meshes, ${snapshot.totalTriangles} triangles, ${snapshot.totalMaterialKeys} material keys, ${snapshot.totalGeometryCount} geometries, generated in ${snapshot.totalGenerationMs} ms`,
    );
    if (process.env.M1_GARDEN_TABLE) {
      console.info(
        snapshot.assets
          .map(
            (asset) =>
              `${asset.id.padEnd(24)} meshes=${String(asset.meshCount).padStart(2)} tris=${String(asset.triangleCount).padStart(6)} mats=${String(asset.materialCount).padStart(2)} ms=${asset.generationMs}`,
          )
          .join('\n'),
      );
    }

    const categories = new Set(snapshot.assets.map((asset) => asset.category));
    expect(categories).toEqual(
      new Set([
        'building',
        'tree',
        'bush',
        'flower',
        'ground-plant',
        'decorative-foliage',
        'material-study',
        'geometry-study',
      ]),
    );
    for (const asset of snapshot.assets) {
      expect(asset.generationStatus, `${asset.label}: ${asset.issues.join('; ')}`).toBe('ready');
      expect(asset.issues, asset.label).toEqual([]);
      expect(asset.meshCount, asset.label).toBeGreaterThan(0);
      expect(asset.triangleCount, asset.label).toBeGreaterThan(0);
      expect(asset.vertexCount, asset.label).toBeGreaterThan(0);
      expect(asset.materialCount, asset.label).toBeGreaterThan(0);
      expect(asset.geometryCount, asset.label).toBeGreaterThan(0);
      expect(asset.generationMs, asset.label).toBeGreaterThanOrEqual(0);
      expect(asset.seed).toBe(`garden-test-seed:${asset.id}`);
      for (const value of [...asset.bounds.min, ...asset.bounds.max, ...asset.bounds.size]) {
        expect(Number.isFinite(value), asset.label).toBe(true);
      }
      expect(asset.bounds.size.every((value) => value > 0), asset.label).toBe(true);
    }
    world.dispose();
  });

  it('is deterministic for the same seed across independent worlds', () => {
    const first = new AssetGardenWorld('deterministic-garden');
    const second = new AssetGardenWorld('deterministic-garden');
    const a = first.getSnapshot();
    const b = second.getSnapshot();
    expect(a.totalMeshes).toBe(b.totalMeshes);
    expect(a.totalTriangles).toBe(b.totalTriangles);
    expect(a.totalVertices).toBe(b.totalVertices);
    expect(a.totalMaterialKeys).toBe(b.totalMaterialKeys);
    expect(a.totalGeometryCount).toBe(b.totalGeometryCount);
    expect(a.assets.map((asset) => [asset.id, asset.triangleCount, asset.vertexCount, asset.bounds.size])).toEqual(
      b.assets.map((asset) => [asset.id, asset.triangleCount, asset.vertexCount, asset.bounds.size]),
    );
    first.dispose();
    second.dispose();
  });

  it('regenerates from a new seed, releases prior resources, and rejects invalid seeds safely', () => {
    const registryDispose = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const materialDispose = vi.spyOn(MaterialLibrary.prototype, 'dispose');
    const world = new AssetGardenWorld(DEFAULT_GARDEN_SEED);
    const before = world.getSnapshot();
    const registriesBefore = registryDispose.mock.calls.length;
    const materialsBefore = materialDispose.mock.calls.length;

    const after = world.regenerate('fresh-garden-seed');
    expect(after.seed).toBe('fresh-garden-seed');
    expect(after.revision).toBe(2);
    expect(after.assets).toHaveLength(26);
    expect(after.assets.every((asset) => asset.generationStatus === 'ready')).toBe(true);
    expect(after.assets[0]?.seed).toBe('fresh-garden-seed:cozy-cottage');
    expect(after.assets.map((asset) => asset.id)).toEqual(before.assets.map((asset) => asset.id));
    expect(registryDispose.mock.calls.length).toBeGreaterThan(registriesBefore);
    expect(materialDispose.mock.calls.length).toBeGreaterThan(materialsBefore);
    expect(
      after.assets.some((asset, index) => {
        const previous = before.assets[index];
        return (
          previous !== undefined &&
          (asset.vertexCount !== previous.vertexCount ||
            asset.triangleCount !== previous.triangleCount ||
            asset.bounds.size.some((value, axis) => value !== previous.bounds.size[axis]))
        );
      }),
    ).toBe(true);

    expect(() => world.regenerate('   ')).toThrow(RangeError);
    expect(world.getSnapshot()).toBe(after);

    const registryCalls = registryDispose.mock.calls.length;
    const materialCalls = materialDispose.mock.calls.length;
    world.dispose();
    world.dispose();
    expect(registryDispose.mock.calls.length).toBeGreaterThan(registryCalls);
    expect(materialDispose.mock.calls.length).toBeGreaterThan(materialCalls);
    expect(() => world.regenerate('after-dispose')).toThrow(/disposed/i);
  });
});
