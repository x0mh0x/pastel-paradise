import { Color, Vector3, type BufferGeometry } from 'three';
import { BufferGeometryBuilder } from '../../geometry/BufferGeometryBuilder';
import { normalizeSmoothNormals } from '../../geometry/normals';
import { lerp } from '../../utilities/math';

export interface RadialLoftRing {
  readonly y: number;
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly centerX?: number;
  readonly centerZ?: number;
  /** Superellipse exponent: 2 = ellipse, higher values square off the section. */
  readonly exponent?: number;
}

export interface SampledRadialRing {
  readonly y: number;
  readonly rx: number;
  readonly rz: number;
  readonly cx: number;
  readonly cz: number;
  readonly exponent: number;
}

export type RadialColorFn = (target: Color, point: Vector3, theta: number, y: number) => void;

export function sampleRadialRing(profile: readonly RadialLoftRing[], y: number): SampledRadialRing {
  if (profile.length < 2) throw new RangeError('A radial loft profile needs at least two rings.');
  const first = profile[0];
  const last = profile[profile.length - 1];
  if (!first || !last) throw new RangeError('Radial loft profile is empty.');
  if (y <= first.y) return normalizeRing(first);
  if (y >= last.y) return normalizeRing(last);

  for (let index = 0; index < profile.length - 1; index += 1) {
    const a = profile[index];
    const b = profile[index + 1];
    if (!a || !b) continue;
    if (y < a.y || y > b.y) continue;
    const span = b.y - a.y;
    const t = span > 0 ? (y - a.y) / span : 0;
    return {
      y,
      rx: Math.max(0.0001, lerp(a.radiusX, b.radiusX, t)),
      rz: Math.max(0.0001, lerp(a.radiusZ, b.radiusZ, t)),
      cx: lerp(a.centerX ?? 0, b.centerX ?? 0, t),
      cz: lerp(a.centerZ ?? 0, b.centerZ ?? 0, t),
      exponent: lerp(a.exponent ?? 2, b.exponent ?? 2, t),
    };
  }
  return normalizeRing(last);
}

function normalizeRing(ring: RadialLoftRing): SampledRadialRing {
  return {
    y: ring.y,
    rx: Math.max(0.0001, ring.radiusX),
    rz: Math.max(0.0001, ring.radiusZ),
    cx: ring.centerX ?? 0,
    cz: ring.centerZ ?? 0,
    exponent: ring.exponent ?? 2,
  };
}

export function radialLoftSurfacePoint(ring: SampledRadialRing, theta: number): Vector3 {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const power = 2 / ring.exponent;
  const x = ring.cx + ring.rx * Math.sign(cos) * Math.abs(cos) ** power;
  const z = ring.cz + ring.rz * Math.sign(sin) * Math.abs(sin) ** power;
  return new Vector3(x, ring.y, z);
}

export function radialLoftFrontPoint(profile: readonly RadialLoftRing[], y: number, x: number): Vector3 | null {
  const ring = sampleRadialRing(profile, y);
  return radialRingFrontPoint(ring, x);
}

export function radialRingFrontPoint(ring: SampledRadialRing, x: number): Vector3 | null {
  const normalized = Math.abs((x - ring.cx) / ring.rx);
  if (normalized > 1) return null;
  const power = ring.exponent;
  const z = ring.cz + ring.rz * Math.max(0, 1 - normalized ** power) ** (1 / power);
  return new Vector3(x, ring.y, z);
}

export function radialRingBackPoint(ring: SampledRadialRing, x: number): Vector3 | null {
  const normalized = Math.abs((x - ring.cx) / ring.rx);
  if (normalized > 1) return null;
  const power = ring.exponent;
  const z = ring.cz - ring.rz * Math.max(0, 1 - normalized ** power) ** (1 / power);
  return new Vector3(x, ring.y, z);
}

export interface RadialLoftOptions {
  readonly profile: readonly RadialLoftRing[];
  readonly radialSegments?: number;
  readonly subdivisions?: number;
  readonly capTop?: boolean;
  readonly capBottom?: boolean;
  readonly color?: RadialColorFn;
}

/**
 * Builds a closed or open organic volume from stacked superellipse rings. This
 * is the primary anatomy/garment lofting primitive for the protagonist.
 */
export function createRadialLoftGeometry(options: RadialLoftOptions): BufferGeometry {
  const { profile } = options;
  if (profile.length < 2) throw new RangeError('A radial loft profile needs at least two rings.');
  for (let index = 1; index < profile.length; index += 1) {
    const previous = profile[index - 1];
    const current = profile[index];
    if (!previous || !current || current.y <= previous.y) {
      throw new RangeError('Radial loft rings must be ordered by strictly increasing y.');
    }
  }
  const radialSegments = Math.max(8, Math.floor(options.radialSegments ?? 36));
  const subdivisions = Math.max(1, Math.floor(options.subdivisions ?? 1));
  const ringCount = (profile.length - 1) * subdivisions + 1;
  const columns = radialSegments + 1;
  const builder = new BufferGeometryBuilder();
  const sampled: SampledRadialRing[] = [];
  const color = options.color ? new Color() : undefined;

  for (let row = 0; row < ringCount; row += 1) {
    const globalT = row / subdivisions;
    const segmentIndex = Math.min(profile.length - 2, Math.floor(globalT));
    const localT = globalT - segmentIndex;
    const a = profile[segmentIndex];
    const b = profile[segmentIndex + 1];
    if (!a || !b) continue;
    const y = lerp(a.y, b.y, localT);
    const ring = sampleRadialRing(profile, y);
    sampled.push(ring);
    for (let column = 0; column <= radialSegments; column += 1) {
      const theta = (column / radialSegments) * Math.PI * 2;
      const point = radialLoftSurfacePoint(ring, theta);
      let vertexColor: readonly [number, number, number] | undefined;
      if (options.color && color) {
        options.color(color, point, theta, y);
        vertexColor = [color.r, color.g, color.b];
      }
      builder.addVertex({
        position: [point.x, point.y, point.z],
        uv: [column / radialSegments, row / (ringCount - 1)],
        color: vertexColor,
      });
    }
  }

  for (let row = 0; row < ringCount - 1; row += 1) {
    for (let column = 0; column < radialSegments; column += 1) {
      const a = row * columns + column;
      const b = (row + 1) * columns + column;
      const c = (row + 1) * columns + column + 1;
      const d = row * columns + column + 1;
      builder.addQuad(a, b, c, d);
    }
  }

  const addCap = (ringIndex: number, top: boolean): void => {
    const ring = sampled[ringIndex];
    if (!ring) return;
    const centerPoint = new Vector3(ring.cx, ring.y, ring.cz);
    let capColor: readonly [number, number, number] | undefined;
    if (options.color && color) {
      options.color(color, centerPoint, 0, ring.y);
      capColor = [color.r, color.g, color.b];
    }
    const centerIndex = builder.addVertex({
      position: [centerPoint.x, centerPoint.y, centerPoint.z],
      uv: [0.5, top ? 1 : 0],
      color: capColor,
    });
    const rowOffset = ringIndex * columns;
    for (let column = 0; column < radialSegments; column += 1) {
      const current = rowOffset + column;
      const next = rowOffset + column + 1;
      if (top) builder.addTriangle(centerIndex, next, current);
      else builder.addTriangle(centerIndex, current, next);
    }
  };

  if (options.capBottom) addCap(0, false);
  if (options.capTop) addCap(ringCount - 1, true);
  const geometry = builder.build();
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface GarmentShellOptions {
  readonly profile: readonly RadialLoftRing[];
  readonly bottomY: number;
  readonly topY: (theta: number) => number;
  readonly radialSegments?: number;
  readonly rows?: number;
  readonly color?: RadialColorFn;
}

/**
 * Open garment shell with an angle-dependent top edge (scoop neckline, dipped
 * hem, etc.). The profile is sampled at each vertex's actual y.
 */
export function createGarmentShellGeometry(options: GarmentShellOptions): BufferGeometry {
  const radialSegments = Math.max(8, Math.floor(options.radialSegments ?? 48));
  const rows = Math.max(2, Math.floor(options.rows ?? 14));
  const columns = radialSegments + 1;
  const builder = new BufferGeometryBuilder();
  const color = options.color ? new Color() : undefined;

  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    for (let column = 0; column <= radialSegments; column += 1) {
      const theta = (column / radialSegments) * Math.PI * 2;
      const top = options.topY(theta);
      const y = lerp(options.bottomY, top, v);
      const ring = sampleRadialRing(options.profile, y);
      const point = radialLoftSurfacePoint(ring, theta);
      let vertexColor: readonly [number, number, number] | undefined;
      if (options.color && color) {
        options.color(color, point, theta, y);
        vertexColor = [color.r, color.g, color.b];
      }
      builder.addVertex({
        position: [point.x, point.y, point.z],
        uv: [column / radialSegments, v],
        color: vertexColor,
      });
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < radialSegments; column += 1) {
      const a = row * columns + column;
      const b = (row + 1) * columns + column;
      const c = (row + 1) * columns + column + 1;
      const d = row * columns + column + 1;
      builder.addQuad(a, b, c, d);
    }
  }

  const geometry = builder.build();
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
