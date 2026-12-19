import { CatmullRomCurve3, Vector3, type BufferGeometry } from 'three';
import { lerp } from '../utilities/math';
import type { RandomSource } from '../utilities/SeededRandom';
import { createSweepGeometry } from './sweep';

export interface BranchPath {
  readonly points: readonly Vector3[];
  readonly radiusStart: number;
  readonly radiusEnd: number;
  readonly depth: number;
}

export interface BranchingOptions {
  origin?: Vector3;
  initialDirection?: Vector3;
  length: number;
  radius: number;
  maxDepth?: number;
  childrenMin?: number;
  childrenMax?: number;
  /** Maximum child tilt away from vertical, in radians. */
  spread?: number;
  lengthDecay?: number;
  radiusDecay?: number;
  curl?: number;
}

export interface BranchGeometryOptions {
  tubularSegments?: number;
  radialSegments?: number;
  bulge?: number;
}

/**
 * Deterministic recursive branch skeleton used by trees, shrubs, and vines.
 * Geometry creation is kept separate so gameplay can reason about branch
 * paths without allocating meshes.
 */
export function generateBranchPaths(options: BranchingOptions, random: RandomSource): BranchPath[] {
  if (!(options.length > 0) || !(options.radius > 0)) {
    throw new RangeError('Branching requires positive length and radius.');
  }
  const maxDepth = Math.max(0, Math.floor(options.maxDepth ?? 2));
  const childrenMin = Math.max(1, Math.floor(options.childrenMin ?? 2));
  const childrenMax = Math.max(childrenMin, Math.floor(options.childrenMax ?? childrenMin));
  const spread = options.spread ?? 0.9;
  const lengthDecay = options.lengthDecay ?? 0.62;
  const radiusDecay = options.radiusDecay ?? 0.58;
  const curl = options.curl ?? 0.16;
  const origin = options.origin?.clone() ?? new Vector3();
  const initialDirection = options.initialDirection?.clone().normalize() ?? new Vector3(0, 1, 0);
  const paths: BranchPath[] = [];
  const segmentsPerBranch = 4;

  const grow = (start: Vector3, direction: Vector3, length: number, radius: number, depth: number): void => {
    const points: Vector3[] = [start.clone()];
    const cursor = start.clone();
    const heading = direction.clone().normalize();
    for (let segment = 0; segment < segmentsPerBranch; segment += 1) {
      heading.x += random.range(-curl, curl);
      heading.y += random.range(-curl * 0.35, curl * 0.55);
      heading.z += random.range(-curl, curl);
      heading.normalize();
      cursor.addScaledVector(heading, length / segmentsPerBranch);
      points.push(cursor.clone());
    }

    const radiusEnd = Math.max(0.003, radius * radiusDecay);
    paths.push({ points, radiusStart: radius, radiusEnd, depth });
    if (depth >= maxDepth) return;

    const childCount = random.integer(childrenMin, childrenMax);
    for (let child = 0; child < childCount; child += 1) {
      const anchorSlot = Math.max(1, Math.floor(random.range(segmentsPerBranch * 0.45, segmentsPerBranch + 0.001)));
      const anchor = points[Math.min(anchorSlot, points.length - 2)] ?? cursor;
      const azimuth = (child / childCount) * Math.PI * 2 + random.range(-0.55, 0.55) + depth * 1.17;
      const tilt = random.range(spread * 0.5, spread);
      const childDirection = new Vector3(
        Math.sin(tilt) * Math.cos(azimuth),
        Math.cos(tilt),
        Math.sin(tilt) * Math.sin(azimuth),
      );
      childDirection.lerp(heading, 0.18).normalize();
      const childLength = length * lengthDecay * random.range(0.82, 1.06);
      const childRadius = Math.max(0.004, radius * radiusDecay * random.range(0.76, 0.96));
      grow(anchor, childDirection, childLength, childRadius, depth + 1);
    }
  };

  grow(origin, initialDirection, options.length, options.radius, 0);
  return paths;
}

export function createBranchGeometry(path: BranchPath, options: BranchGeometryOptions = {}): BufferGeometry {
  if (path.points.length < 2) {
    throw new RangeError('A branch path needs at least two points.');
  }
  const curve = new CatmullRomCurve3(path.points.map((point) => point.clone()), false, 'centripetal');
  const bulge = options.bulge ?? 0.08;
  return createSweepGeometry(curve, {
    tubularSegments: options.tubularSegments ?? 10,
    radialSegments: options.radialSegments ?? 7,
    radius: (t) => Math.max(0.002, lerp(path.radiusStart, path.radiusEnd, t) * (1 + bulge * Math.sin(Math.PI * t))),
  });
}

export function createBranchingGeometry(
  paths: readonly BranchPath[],
  options: BranchGeometryOptions = {},
): BufferGeometry[] {
  return paths.map((path) => createBranchGeometry(path, options));
}
