import { Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { createMatrix, createRoundedSlabGeometry, validateGeometry } from '../../src/geometry';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { MeshComposer } from '../../src/procedural/MeshComposer';
import { flowerAsset } from '../../src/vegetation/flower';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('M1 procedural composition and ownership', () => {
  it('merges repeated parts by material into one draw batch without mutating source geometry', () => {
    const resources = new DisposalRegistry();
    const materials = new MaterialLibrary();
    const material = materials.getPreset('composer-test', 'ceramic', { color: '#ffd9e8' });
    const template = createRoundedSlabGeometry({ width: 0.6, height: 0.4, depth: 0.2, segments: 20 });
    template.computeBoundingBox();
    const originalBounds = template.boundingBox?.clone();

    const composer = new MeshComposer(resources);
    composer.add(template, material, createMatrix({ position: [-1, 0, 0] }));
    composer.add(template, material, createMatrix({ position: [1, 0, 0] }));
    expect(composer.batchCount).toBe(1);
    const group = composer.build('MergedTest');
    expect(group.children).toHaveLength(1);
    const merged = group.children[0];
    expect(merged).toBeInstanceOf(Mesh);
    if (!(merged instanceof Mesh)) throw new Error('Expected merged mesh.');
    expect(merged.material).toBe(material);
    expect(resources.size).toBe(1);
    expect(validateGeometry(merged.geometry).valid).toBe(true);
    expect(merged.geometry.boundingBox?.min.x ?? 0).toBeCloseTo((originalBounds?.min.x ?? 0) - 1, 4);
    expect(merged.geometry.boundingBox?.max.x ?? 0).toBeCloseTo((originalBounds?.max.x ?? 0) + 1, 4);
    expect(template.boundingBox?.min.x).toBeCloseTo(originalBounds?.min.x ?? Number.NaN, 8);
    expect(template.getAttribute('position').count).toBeLessThan(merged.geometry.getAttribute('position').count);

    resources.dispose();
    materials.dispose();
  });

  it('keeps shadow configurations in separate batches while sharing materials', () => {
    const resources = new DisposalRegistry();
    const materials = new MaterialLibrary();
    const material = materials.getPreset('shadow-test', 'paintedWood', { color: '#fff4e6' });
    const template = createRoundedSlabGeometry({ width: 0.4, height: 0.4, depth: 0.12, segments: 16 });
    const composer = new MeshComposer(resources);
    composer.add(template, material, undefined, { castShadow: true });
    composer.add(template, material, createMatrix({ position: [0.5, 0, 0] }), { castShadow: false });
    const group = composer.build();
    expect(group.children).toHaveLength(2);
    expect(resources.size).toBe(2);
    expect(group.children.every((child) => child instanceof Mesh && child.material === material)).toBe(true);
    resources.dispose();
    materials.dispose();
  });

  it('supports shared world services without premature asset-owned disposal', () => {
    const materials = new MaterialLibrary();
    const resources = new DisposalRegistry();
    const flower = flowerAsset.create(
      { style: 'pom', petalCount: 12 },
      { seed: 'shared-services', materials, resources },
    );
    expect(materials.size).toBeGreaterThan(0);
    expect(resources.size).toBeGreaterThan(0);
    const materialCount = materials.size;
    const geometryCount = resources.size;

    flower.dispose();
    flower.dispose();
    expect(materials.size).toBe(materialCount);
    expect(resources.size).toBe(geometryCount);
    expect(resources.disposed).toBe(false);

    resources.dispose();
    materials.dispose();
    expect(resources.disposed).toBe(true);
    expect(resources.size).toBe(0);
    expect(materials.size).toBe(0);
  });

  it('still owns and disposes private services by default', () => {
    const registryDispose = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const materialDispose = vi.spyOn(MaterialLibrary.prototype, 'dispose');
    const flower = flowerAsset.create();
    expect(registryDispose).not.toHaveBeenCalled();
    expect(materialDispose).not.toHaveBeenCalled();
    flower.dispose();
    expect(registryDispose).toHaveBeenCalledTimes(1);
    expect(materialDispose).toHaveBeenCalledTimes(1);
  });
});
