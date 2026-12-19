import type { BufferGeometry, Curve, Vector3 } from 'three';
import { BufferGeometryBuilder } from './BufferGeometryBuilder';

export interface SweepGeometryOptions {
  tubularSegments: number;
  radialSegments: number;
  /** Constant radius or a radius profile evaluated along (t, angle). */
  radius: number | ((t: number, angle: number) => number);
  closed?: boolean;
}

/**
 * Sweeps a circular or shaped cross-section along any Three.js Curve using
 * Frenet frames. Suitable for vines, ribbon trims, handles, and curved stems.
 */
export function createSweepGeometry(curve: Curve<Vector3>, options: SweepGeometryOptions): BufferGeometry {
  const { tubularSegments, radialSegments, closed = false } = options;
  if (tubularSegments < 2 || radialSegments < 3) {
    throw new RangeError('A sweep needs at least 2 tubular and 3 radial segments.');
  }

  const frames = curve.computeFrenetFrames(tubularSegments, closed);
  const builder = new BufferGeometryBuilder();
  const point = curve.getPointAt(0);
  const radialColumns = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    curve.getPointAt(t, point);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const radius = typeof options.radius === 'number' ? options.radius : options.radius(t, angle);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      builder.addVertex({
        position: [
          point.x + radius * (cos * normal.x + sin * binormal.x),
          point.y + radius * (cos * normal.y + sin * binormal.y),
          point.z + radius * (cos * normal.z + sin * binormal.z),
        ],
        uv: [t, j / radialSegments],
      });
    }
  }

  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * radialColumns + j;
      const b = (i + 1) * radialColumns + j;
      const d = i * radialColumns + j + 1;
      const c = (i + 1) * radialColumns + j + 1;

      // Winding chosen so computed normals point away from the curve.
      builder.addTriangle(a, d, b);
      builder.addTriangle(b, d, c);
    }
  }

  return builder.build();
}
