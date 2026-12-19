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

/**
 * Remaps existing UVs into the unit square by their per-axis extrema. This is
 * useful for ExtrudeGeometry output, whose raw UVs are expressed in shape
 * units rather than normalized texture coordinates.
 */
export function normalizeUvBounds(geometry: BufferGeometry): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  if (!uv) {
    throw new Error('UV normalization requires an existing uv attribute.');
  }
  if (uv.count === 0) return geometry;

  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < uv.count; index += 1) {
    const u = uv.getX(index);
    const v = uv.getY(index);
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  const spanU = maxU - minU;
  const spanV = maxV - minV;
  const normalized = new Float32Array(uv.count * 2);
  for (let index = 0; index < uv.count; index += 1) {
    normalized[index * 2] = spanU > 0 ? (uv.getX(index) - minU) / spanU : 0.5;
    normalized[index * 2 + 1] = spanV > 0 ? (uv.getY(index) - minV) / spanV : 0.5;
  }
  geometry.setAttribute('uv', new BufferAttribute(normalized, 2));
  return geometry;
}
