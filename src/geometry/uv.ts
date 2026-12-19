import { BufferAttribute, type BufferGeometry } from 'three';

/**
 * Projects geometry-space X/Y onto normalized UVs. Useful for extruded shapes
 * and front-projected trims that need a predictable texture coordinate frame.
 */
export function applyPlanarUv(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute('position');
  if (!position) {
    throw new Error('Planar UV projection requires a position attribute.');
  }
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) {
    throw new Error('Unable to compute geometry bounds for UV projection.');
  }

  const spanX = bounds.max.x - bounds.min.x;
  const spanY = bounds.max.y - bounds.min.y;
  const uvs = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    uvs[index * 2] = spanX > 0 ? (position.getX(index) - bounds.min.x) / spanX : 0.5;
    uvs[index * 2 + 1] = spanY > 0 ? (position.getY(index) - bounds.min.y) / spanY : 0.5;
  }
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  return geometry;
}
