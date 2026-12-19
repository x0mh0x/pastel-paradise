import { Vector3, type BufferGeometry } from 'three';

/**
 * Ensures a geometry has unit-length smooth normals. Rare collapsed-pole
 * vertices receive a stable outward radial normal instead of a zero vector.
 */
export function normalizeSmoothNormals(geometry: BufferGeometry): BufferGeometry {
  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  if (!position || !normal) {
    throw new Error('Normal repair requires position and normal attributes.');
  }
  const fallback = new Vector3();
  const vector = new Vector3();
  for (let index = 0; index < normal.count; index += 1) {
    vector.set(normal.getX(index), normal.getY(index), normal.getZ(index));
    if (!Number.isFinite(vector.x + vector.y + vector.z) || vector.lengthSq() < 1e-12) {
      fallback.set(position.getX(index), position.getY(index), position.getZ(index));
      if (fallback.lengthSq() < 1e-12) fallback.set(0, 1, 0);
      vector.copy(fallback).normalize();
    } else {
      vector.normalize();
    }
    normal.setXYZ(index, vector.x, vector.y, vector.z);
  }
  normal.needsUpdate = true;
  return geometry;
}
