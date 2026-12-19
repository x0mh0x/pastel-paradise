import { Mesh, type BufferGeometry, type Object3D } from 'three';

export function collectMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

/** Quantized FNV-1a digest over mesh names and vertex attributes. */
export function geometryDigest(root: Object3D): string {
  let hash = 2166136261;
  const mix = (value: number): void => {
    hash ^= value | 0;
    hash = Math.imul(hash, 16777619);
  };
  for (const mesh of collectMeshes(root)) {
    for (let index = 0; index < mesh.name.length; index += 1) mix(mesh.name.charCodeAt(index));
    for (const name of Object.keys(mesh.geometry.attributes).sort()) {
      const attribute = mesh.geometry.getAttribute(name);
      mix(attribute.itemSize);
      mix(attribute.count);
      for (let index = 0; index < attribute.array.length; index += 1) {
        mix(Math.round(Number(attribute.array[index]) * 100_000));
      }
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function geometryVertexCount(geometry: BufferGeometry): number {
  return geometry.getAttribute('position')?.count ?? 0;
}
