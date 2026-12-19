import { Color, Vector3, type BufferGeometry } from 'three';
import { BufferGeometryBuilder } from './BufferGeometryBuilder';
import { lerp } from '../utilities/math';

export interface ParametricSurfaceOptions {
  uSegments: number;
  vSegments: number;
  uMin?: number;
  uMax?: number;
  vMin?: number;
  vMax?: number;
  /** Evaluates the surface position for parameters (u, v). */
  position: (u: number, v: number, target: Vector3) => void;
  /** Optional linear-space vertex color evaluated at each sample. */
  color?: (u: number, v: number, target: Color) => void;
  /** Defaults to normalized grid coordinates in [0, 1]. */
  uv?: (u: number, v: number, uRatio: number, vRatio: number) => readonly [number, number];
  flipWinding?: boolean;
}

/**
 * Samples any position(u, v) surface into an indexed BufferGeometry with
 * generated normals, custom UVs, optional vertex colors, and bounds.
 */
export function createParametricSurfaceGeometry(options: ParametricSurfaceOptions): BufferGeometry {
  const { uSegments, vSegments } = options;
  if (!Number.isInteger(uSegments) || uSegments < 1 || !Number.isInteger(vSegments) || vSegments < 1) {
    throw new RangeError('Parametric surfaces require positive integer segment counts.');
  }

  const uMin = options.uMin ?? 0;
  const uMax = options.uMax ?? 1;
  const vMin = options.vMin ?? 0;
  const vMax = options.vMax ?? 1;
  const builder = new BufferGeometryBuilder();
  const position = new Vector3();
  const sampledColor = new Color();
  const columns = uSegments + 1;

  for (let iv = 0; iv <= vSegments; iv += 1) {
    const vRatio = iv / vSegments;
    const v = lerp(vMin, vMax, vRatio);
    for (let iu = 0; iu <= uSegments; iu += 1) {
      const uRatio = iu / uSegments;
      const u = lerp(uMin, uMax, uRatio);
      options.position(u, v, position);
      const uv = options.uv ? options.uv(u, v, uRatio, vRatio) : ([uRatio, vRatio] as const);

      let color: readonly [number, number, number] | undefined;
      if (options.color) {
        options.color(u, v, sampledColor);
        color = [sampledColor.r, sampledColor.g, sampledColor.b];
      }

      builder.addVertex({
        position: [position.x, position.y, position.z],
        uv,
        color,
      });
    }
  }

  for (let iv = 0; iv < vSegments; iv += 1) {
    for (let iu = 0; iu < uSegments; iu += 1) {
      const a = iu + iv * columns;
      const b = a + 1;
      const d = a + columns;
      const c = d + 1;

      if (options.flipWinding) {
        builder.addTriangle(a, c, b);
        builder.addTriangle(a, d, c);
      } else {
        builder.addTriangle(a, b, c);
        builder.addTriangle(a, c, d);
      }
    }
  }

  return builder.build();
}
