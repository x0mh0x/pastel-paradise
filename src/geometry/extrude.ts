import { ExtrudeGeometry, type Shape } from 'three';
import { normalizeUvBounds } from './uv';

export interface ExtrudedShapeOptions {
  depth: number;
  bevelEnabled?: boolean;
  bevelThickness?: number;
  bevelSize?: number;
  bevelSegments?: number;
  curveSegments?: number;
  steps?: number;
}

/** Extrudes a 2D Shape with soft rounded bevel defaults for chunky toy-like forms. */
export function createExtrudedGeometry(shape: Shape, options: ExtrudedShapeOptions): ExtrudeGeometry {
  if (!(options.depth > 0)) {
    throw new RangeError('Extrusion depth must be greater than zero.');
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: options.depth,
    bevelEnabled: options.bevelEnabled ?? true,
    bevelThickness: options.bevelThickness ?? 0.08,
    bevelSize: options.bevelSize ?? 0.08,
    bevelSegments: options.bevelSegments ?? 4,
    curveSegments: options.curveSegments ?? 12,
    steps: options.steps ?? 1,
  });
  normalizeUvBounds(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
