import { BufferAttribute, Color, type BufferGeometry } from 'three';
import { createParametricSurfaceGeometry } from '../../geometry/parametric';

export interface DomeColorStops {
  readonly center: string;
  readonly mid?: string;
  readonly edge: string;
  readonly midOffset?: number;
}

export interface DomeGeometryOptions {
  readonly radiusX: number;
  readonly radiusY: number;
  readonly depth: number;
  readonly segments?: number;
  readonly rings?: number;
  readonly colors?: DomeColorStops;
}

/**
 * Smooth ellipsoid cap facing +Z. Used for layered eye whites, gradient irises,
 * pupils, and catchlights.
 */
export function createDomeGeometry(options: DomeGeometryOptions): BufferGeometry {
  if (!(options.radiusX > 0) || !(options.radiusY > 0) || !(options.depth > 0)) {
    throw new RangeError('Dome dimensions must be positive.');
  }
  const center = options.colors ? new Color(options.colors.center) : undefined;
  const mid = options.colors ? new Color(options.colors.mid ?? options.colors.center) : undefined;
  const edge = options.colors ? new Color(options.colors.edge) : undefined;
  const midOffset = options.colors?.midOffset ?? 0.5;
  const geometry = createParametricSurfaceGeometry({
    uSegments: options.segments ?? 28,
    vSegments: options.rings ?? 8,
    vMin: 0,
    vMax: 1,
    flipWinding: true,
    position(u, v, target) {
      const theta = u * Math.PI * 2;
      const r = v;
      const x = options.radiusX * r * Math.cos(theta);
      const y = options.radiusY * r * Math.sin(theta);
      const z = options.depth * Math.sqrt(Math.max(0, 1 - r * r));
      target.set(x, y, z);
    },
    color:
      center && mid && edge
        ? (_u, v, target) => {
            if (v <= midOffset) target.copy(center).lerp(mid, midOffset > 0 ? v / midOffset : 1);
            else target.copy(mid).lerp(edge, (v - midOffset) / Math.max(0.0001, 1 - midOffset));
          }
        : undefined,
  });
  const position = geometry.getAttribute('position');
  const normals = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const nx = x / (options.radiusX * options.radiusX);
    const ny = y / (options.radiusY * options.radiusY);
    const nz = z / (options.depth * options.depth);
    const length = Math.hypot(nx, ny, nz);
    normals[index * 3] = length > 1e-9 ? nx / length : 0;
    normals[index * 3 + 1] = length > 1e-9 ? ny / length : 0;
    normals[index * 3 + 2] = length > 1e-9 ? nz / length : 1;
  }
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
