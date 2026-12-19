import type { BufferGeometry } from 'three';
import { valueNoise3D } from '../utilities/noise';
import { createParametricSurfaceGeometry } from './parametric';
import { normalizeSmoothNormals } from './normals';

export interface OrganicBlobOptions {
  radius?: number;
  widthSegments?: number;
  heightSegments?: number;
  lobes?: number;
  lobeAmplitude?: number;
  verticalSquash?: number;
  noiseAmplitude?: number;
  seed?: number;
}

/**
 * Smooth sculpted foliage/fruit volume. Unlike a stock sphere, its silhouette
 * is shaped by harmonic lobes and deterministic 3D value noise while retaining
 * clean UVs and smooth normals.
 */
export function createOrganicBlobGeometry(options: OrganicBlobOptions = {}): BufferGeometry {
  const radius = options.radius ?? 1;
  const lobes = Math.max(2, Math.floor(options.lobes ?? 6));
  const lobeAmplitude = options.lobeAmplitude ?? 0.12;
  const squash = options.verticalSquash ?? 0.92;
  const noiseAmplitude = options.noiseAmplitude ?? 0.1;
  const seed = options.seed ?? 1;
  const widthSegments = Math.max(6, Math.floor(options.widthSegments ?? 18));
  const heightSegments = Math.max(4, Math.floor(options.heightSegments ?? 12));

  const geometry = createParametricSurfaceGeometry({
    uSegments: widthSegments,
    vSegments: heightSegments,
    vMin: 0,
    vMax: Math.PI,
    position(u, v, target) {
      const theta = u * Math.PI * 2;
      const sinPhi = Math.max(0, Math.sin(v));
      const cosPhi = Math.cos(v);
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const lobe = Math.cos(lobes * theta + seed * 0.73) * lobeAmplitude * sinPhi * sinPhi;
      const noise = (valueNoise3D(nx * 1.7 + seed * 0.11, ny * 1.7, nz * 1.7 - seed * 0.07, seed) - 0.5) * noiseAmplitude * 2;
      const shapedRadius = radius * (1 + lobe + noise);
      target.set(shapedRadius * nx, shapedRadius * ny * squash, shapedRadius * nz);
    },
  });
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
