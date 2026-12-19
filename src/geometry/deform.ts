import { Vector3, type BufferGeometry } from 'three';

export type VertexDeformer = (position: Vector3, index: number) => void;

export interface DeformGeometryOptions {
  recomputeNormals?: boolean;
  recomputeBounds?: boolean;
}

/**
 * Applies a deterministic vertex-space deformation in place and refreshes
 * derived data. Used for fluted roofs, organic foliage, and controlled
 * silhouette variation.
 */
export function deformGeometry(
  geometry: BufferGeometry,
  deformer: VertexDeformer,
  options: DeformGeometryOptions = {},
): BufferGeometry {
  const position = geometry.getAttribute('position');
  if (!position) {
    throw new Error('Cannot deform geometry without a position attribute.');
  }
  const vertex = new Vector3();
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    deformer(vertex, index);
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }
  position.needsUpdate = true;
  if (options.recomputeNormals ?? true) {
    geometry.computeVertexNormals();
  }
  if (options.recomputeBounds ?? true) {
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return geometry;
}
