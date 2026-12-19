import { Box3, Mesh, MeshPhysicalMaterial, type Material } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cozyCottageAsset } from '../../src/buildings/cozyCottage';
import { exportObjectToGlb, importGlbAsGroup } from '../../src/procedural/glbSerialization';
import { flowerAsset } from '../../src/vegetation/flower';

class NodeFileReader {
  result: string | ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsArrayBuffer(blob: Blob): void {
    blob
      .arrayBuffer()
      .then((buffer) => {
        this.result = buffer;
        this.onloadend?.();
      })
      .catch((error: unknown) => this.onerror?.(error));
  }
}

const originalFileReader = globalThis.FileReader;

beforeAll(() => {
  (globalThis as unknown as { FileReader: unknown }).FileReader = NodeFileReader;
});

afterAll(() => {
  (globalThis as unknown as { FileReader: unknown }).FileReader = originalFileReader;
});

describe('GLB serialization proof of concept', () => {
  it('round-trips a production building with geometry and PBR materials preserved', async () => {
    const asset = cozyCottageAsset.create({}, { seed: 'glb-cottage-proof' });
    const originalBounds = asset.bounds.clone();
    const glb = await exportObjectToGlb(asset.root);
    const header = new TextDecoder().decode(new Uint8Array(glb, 0, 4));
    expect(header).toBe('glTF');
    expect(glb.byteLength).toBeGreaterThan(20_000);

    const imported = await importGlbAsGroup(glb);
    imported.updateMatrixWorld(true);
    let meshCount = 0;
    let triangleCount = 0;
    let vertexColorMeshes = 0;
    let clearcoatMaterials = 0;
    let sheenMaterials = 0;
    let transparentMaterials = 0;
    let emissiveMaterials = 0;
    const materials = new Set<Material>();
    imported.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      meshCount += 1;
      const position = object.geometry.getAttribute('position');
      const index = object.geometry.getIndex();
      triangleCount += Math.round((index ? index.count : position.count) / 3);
      if (object.geometry.getAttribute('color')) vertexColorMeshes += 1;
      if (Array.isArray(object.material)) {
        for (const material of object.material) materials.add(material);
      } else {
        materials.add(object.material);
      }
    });

    expect(meshCount).toBe(asset.metadata.meshCount);
    expect(triangleCount).toBe(asset.metadata.triangleCount);
    expect(materials.size).toBe(asset.metadata.materialCount);
    expect(vertexColorMeshes).toBeGreaterThan(0);
    for (const material of materials) {
      if (material instanceof MeshPhysicalMaterial) {
        if (material.clearcoat > 0) clearcoatMaterials += 1;
        if (material.sheen > 0) sheenMaterials += 1;
        if (material.emissiveIntensity > 0 && material.emissive.getHex() !== 0) emissiveMaterials += 1;
      }
      if (material.transparent) transparentMaterials += 1;
    }
    expect(clearcoatMaterials).toBeGreaterThan(0);
    expect(transparentMaterials).toBeGreaterThan(0);
    expect(sheenMaterials + emissiveMaterials).toBeGreaterThan(0);
    const importedBounds = new Box3().setFromObject(imported);
    expect(importedBounds.min.x).toBeCloseTo(originalBounds.min.x, 3);
    expect(importedBounds.max.y).toBeCloseTo(originalBounds.max.y, 3);
    expect(importedBounds.min.z).toBeCloseTo(originalBounds.min.z, 3);

    console.info(
      `[GLB POC] cottage: ${(glb.byteLength / 1024).toFixed(1)} KiB, ${meshCount} meshes, ${materials.size} materials, clearcoat=${clearcoatMaterials}, sheen=${sheenMaterials}, transparent=${transparentMaterials}, emissive=${emissiveMaterials}`,
    );
    asset.dispose();
  });

  it('preserves vertex-colored botanical geometry through GLB re-import', async () => {
    const asset = flowerAsset.create({}, { seed: 'glb-flower-proof' });
    const glb = await exportObjectToGlb(asset.root);
    const imported = await importGlbAsGroup(glb);
    let vertexColorMeshes = 0;
    let triangles = 0;
    imported.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (object.geometry.getAttribute('color')) vertexColorMeshes += 1;
      const position = object.geometry.getAttribute('position');
      triangles += Math.round(position.count / 3);
    });
    expect(vertexColorMeshes).toBeGreaterThan(0);
    expect(triangles).toBe(asset.metadata.triangleCount);
    console.info(`[GLB POC] flower: ${(glb.byteLength / 1024).toFixed(1)} KiB, ${triangles} triangles`);
    asset.dispose();
  });
});
