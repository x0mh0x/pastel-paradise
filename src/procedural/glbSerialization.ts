import type { Group, Object3D } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Optional M1 serialization proof of concept. Procedural generation remains the
 * source of truth; this helper exists for tooling/export evaluation only.
 */
export async function exportObjectToGlb(root: Object3D): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, {
    binary: true,
    onlyVisible: true,
    trs: false,
  });
  if (!(result instanceof ArrayBuffer)) {
    throw new Error('GLTFExporter did not return a binary GLB ArrayBuffer.');
  }
  return result;
}

export async function importGlbAsGroup(data: ArrayBuffer): Promise<Group> {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(data, '');
  return gltf.scene;
}
