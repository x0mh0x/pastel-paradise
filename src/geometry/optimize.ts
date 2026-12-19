import type { BufferGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Welds coincident vertices and rebuilds bounds. Generators call this only on
 * assets whose seams should be shared (hard-edged trims may intentionally skip it).
 */
export function optimizeGeometry(geometry: BufferGeometry, tolerance = 1e-4): BufferGeometry {
  if (!(tolerance > 0)) {
    throw new RangeError('Geometry weld tolerance must be greater than zero.');
  }
  const optimized = mergeVertices(geometry, tolerance);
  optimized.computeBoundingBox();
  optimized.computeBoundingSphere();
  return optimized;
}
