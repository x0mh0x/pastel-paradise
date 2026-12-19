import { LatheGeometry, Vector2 } from 'three';

export type LatheProfilePoint = readonly [radius: number, height: number];

export interface LatheGeometryOptions {
  segments?: number;
  phiStart?: number;
  phiLength?: number;
}

/**
 * Revolves a 2D profile around the Y axis. Profile points are [radius, height]
 * and should be ordered from bottom to top for outward-facing normals.
 */
export function createLatheGeometry(
  profile: readonly LatheProfilePoint[],
  options: LatheGeometryOptions = {},
): LatheGeometry {
  if (profile.length < 2) {
    throw new RangeError('A lathe profile needs at least two points.');
  }
  const points = profile.map(([radius, height]) => {
    if (!Number.isFinite(radius) || radius < 0 || !Number.isFinite(height)) {
      throw new RangeError(`Invalid lathe profile point: [${radius}, ${height}]`);
    }
    return new Vector2(radius, height);
  });

  const geometry = new LatheGeometry(
    points,
    options.segments ?? 32,
    options.phiStart ?? 0,
    options.phiLength ?? Math.PI * 2,
  );
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
