import { Vector3 } from 'three';
import { clamp } from '../utilities/math';
import type { TerrainConfig } from './types';

/**
 * Dense deterministic height grid with bilinear elevation and smooth finite
 * difference normal sampling for presentation, water depth, and future systems.
 */
export class TerrainHeightfield {
  readonly verticesPerSide: number;
  readonly cellWidth: number;
  readonly cellDepth: number;
  readonly heights: Float32Array;
  readonly minHeight: number;
  readonly maxHeight: number;

  constructor(
    readonly config: TerrainConfig,
    sampleHeight: (x: number, z: number) => number,
  ) {
    this.verticesPerSide = config.resolution + 1;
    this.cellWidth = config.width / config.resolution;
    this.cellDepth = config.depth / config.resolution;
    this.heights = new Float32Array(this.verticesPerSide * this.verticesPerSide);

    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    const halfWidth = config.width * 0.5;
    const halfDepth = config.depth * 0.5;
    for (let iz = 0; iz < this.verticesPerSide; iz += 1) {
      const z = -halfDepth + iz * this.cellDepth;
      for (let ix = 0; ix < this.verticesPerSide; ix += 1) {
        const x = -halfWidth + ix * this.cellWidth;
        const height = sampleHeight(x, z);
        this.heights[iz * this.verticesPerSide + ix] = height;
        if (height < min) min = height;
        if (height > max) max = height;
      }
    }
    this.minHeight = min;
    this.maxHeight = max;
  }

  get vertexCount(): number {
    return this.heights.length;
  }

  get triangleCount(): number {
    return this.config.resolution * this.config.resolution * 2;
  }

  /** Bilinearly interpolated height in world meters. Outside the grid clamps to the edge. */
  sampleHeight(x: number, z: number): number {
    const gx = clamp((x + this.config.width * 0.5) / this.cellWidth, 0, this.verticesPerSide - 1);
    const gz = clamp((z + this.config.depth * 0.5) / this.cellDepth, 0, this.verticesPerSide - 1);
    const ix = Math.min(Math.floor(gx), this.verticesPerSide - 2);
    const iz = Math.min(Math.floor(gz), this.verticesPerSide - 2);
    const fx = gx - ix;
    const fz = gz - iz;
    const i00 = iz * this.verticesPerSide + ix;
    const i10 = i00 + 1;
    const i01 = i00 + this.verticesPerSide;
    const i11 = i01 + 1;
    const h00 = this.heights[i00] ?? 0;
    const h10 = this.heights[i10] ?? 0;
    const h01 = this.heights[i01] ?? 0;
    const h11 = this.heights[i11] ?? 0;
    const top = h00 + (h10 - h00) * fx;
    const bottom = h01 + (h11 - h01) * fx;
    return top + (bottom - top) * fz;
  }

  /** Returns a smooth upward-facing normal at a world position. */
  sampleNormal(x: number, z: number, target = new Vector3()): Vector3 {
    const epsilon = Math.max(this.cellWidth, this.cellDepth) * 0.55;
    const left = this.sampleHeight(x - epsilon, z);
    const right = this.sampleHeight(x + epsilon, z);
    const near = this.sampleHeight(x, z - epsilon);
    const far = this.sampleHeight(x, z + epsilon);
    const dhdx = (right - left) / (2 * epsilon);
    const dhdz = (far - near) / (2 * epsilon);
    return target.set(-dhdx, 1, -dhdz).normalize();
  }

  heightAtIndex(index: number): number {
    return this.heights[index] ?? 0;
  }
}
