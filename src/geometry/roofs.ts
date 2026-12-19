import { CatmullRomCurve3, LineCurve3, Shape, Vector2, Vector3, type BufferGeometry } from 'three';
import { clamp } from '../utilities/math';
import { deformGeometry } from './deform';
import { createExtrudedGeometry } from './extrude';
import { createLatheGeometry } from './lathe';
import { normalizeSmoothNormals } from './normals';
import { createSweepGeometry } from './sweep';

export interface BellRoofOptions {
  radiusX: number;
  radiusZ?: number;
  height: number;
  radialSegments?: number;
  flutes?: number;
  fluteAmplitude?: number;
}

/**
 * Closed storybook bell/thatch roof. A thick lathed shell is scaled to an oval
 * plan and softly fluted so highlights ripple over handcrafted lobes.
 */
export function createBellRoofGeometry(options: BellRoofOptions): BufferGeometry {
  const { radiusX, height } = options;
  const radiusZ = options.radiusZ ?? radiusX;
  if (!(radiusX > 0) || !(radiusZ > 0) || !(height > 0)) {
    throw new RangeError('Bell roof dimensions must be positive.');
  }
  const profile = [
    [0, 0.085],
    [0.5, 0.085],
    [0.86, 0.04],
    [1, 0],
    [1.035, 0.06],
    [1.01, 0.135],
    [0.93, 0.3],
    [0.77, 0.55],
    [0.55, 0.78],
    [0.29, 0.93],
    [0.11, 0.985],
    [0, 1],
  ] as const;
  const geometry = createLatheGeometry(profile, { segments: options.radialSegments ?? 56 });
  geometry.scale(radiusX, height, radiusZ);

  const flutes = Math.max(0, Math.floor(options.flutes ?? 12));
  const amplitude = options.fluteAmplitude ?? 0.032;
  if (flutes > 0 && amplitude !== 0) {
    deformGeometry(geometry, (vertex) => {
      const normalizedY = clamp(vertex.y / height, 0, 1);
      const weight = Math.sin(Math.PI * normalizedY) ** 0.65;
      const angle = Math.atan2(vertex.z / radiusZ, vertex.x / radiusX);
      const factor = 1 + amplitude * weight * Math.cos(flutes * angle);
      vertex.x *= factor;
      vertex.z *= factor;
    });
  }
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface CurvedGableRoofOptions {
  width: number;
  depth: number;
  rise: number;
  thickness?: number;
  eaveOverhang?: number;
  /** Control-point X as a fraction of roof half-width. */
  controlX?: number;
  /** Control-point Y as a fraction of rise. */
  controlY?: number;
  bevel?: number;
  curveSegments?: number;
}

/**
 * Closed beveled roof shell extruded along Z. Quadratic curves give each slope
 * a bell-cast or vaulted silhouette; thickness is modeled rather than faked
 * with a single surface.
 */
export function createCurvedGableRoofGeometry(options: CurvedGableRoofOptions): BufferGeometry {
  const { width, depth, rise } = options;
  if (!(width > 0) || !(depth > 0) || !(rise > 0)) {
    throw new RangeError('Curved gable roof dimensions must be positive.');
  }
  const thickness = options.thickness ?? 0.16;
  if (!(thickness > 0) || thickness >= rise) {
    throw new RangeError('Roof thickness must be positive and smaller than rise.');
  }
  const halfWidth = width / 2 + (options.eaveOverhang ?? 0.32);
  const controlX = options.controlX ?? 0.52;
  const controlY = options.controlY ?? 0.28;
  const bevel = options.bevel ?? 0.025;

  const shape = new Shape();
  shape.moveTo(-halfWidth, 0);
  shape.quadraticCurveTo(-halfWidth * controlX, rise * controlY, 0, rise);
  shape.quadraticCurveTo(halfWidth * controlX, rise * controlY, halfWidth, 0);
  shape.lineTo(halfWidth, -thickness);
  shape.quadraticCurveTo(halfWidth * controlX, rise * controlY - thickness, 0, rise - thickness);
  shape.quadraticCurveTo(-halfWidth * controlX, rise * controlY - thickness, -halfWidth, -thickness);
  shape.closePath();

  const extrudeDepth = Math.max(0.02, depth - bevel * 2);
  const geometry = createExtrudedGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: options.curveSegments ?? 18,
    steps: 1,
  });
  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    geometry.translate(0, 0, -(geometry.boundingBox.min.z + geometry.boundingBox.max.z) / 2);
  }
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface GablePanelOptions {
  width: number;
  rise: number;
  thickness?: number;
  eaveOverhang?: number;
  controlX?: number;
  controlY?: number;
  bevel?: number;
}

/**
 * Infill panel for the front/back gable beneath a curved roof. The outline is
 * clipped from the same quadratic roof profile so wall and roof meet cleanly.
 */
export function createGablePanelGeometry(options: GablePanelOptions): BufferGeometry {
  const { width, rise } = options;
  if (!(width > 0) || !(rise > 0)) {
    throw new RangeError('Gable panel dimensions must be positive.');
  }
  const halfWall = width / 2;
  const roofHalf = halfWall + (options.eaveOverhang ?? 0.32);
  const controlX = options.controlX ?? 0.52;
  const controlY = options.controlY ?? 0.28;
  const thickness = options.thickness ?? 0.12;
  const bevel = options.bevel ?? 0.02;

  const leftCurve = new QuadraticBezier(
    new Vector2(-roofHalf, 0),
    new Vector2(-roofHalf * controlX, rise * controlY),
    new Vector2(0, rise),
  );
  const rightCurve = new QuadraticBezier(
    new Vector2(0, rise),
    new Vector2(roofHalf * controlX, rise * controlY),
    new Vector2(roofHalf, 0),
  );
  const samples = 40;
  const boundary: Vector2[] = [];
  for (let index = 0; index <= samples; index += 1) {
    const point = leftCurve.point(index / samples);
    if (Math.abs(point.x) <= halfWall + 1e-4) boundary.push(point);
  }
  for (let index = 1; index <= samples; index += 1) {
    const point = rightCurve.point(index / samples);
    if (Math.abs(point.x) <= halfWall + 1e-4) boundary.push(point);
  }

  const shape = new Shape();
  shape.moveTo(-halfWall, 0);
  shape.lineTo(halfWall, 0);
  for (let index = boundary.length - 1; index >= 0; index -= 1) {
    const point = boundary[index];
    if (point) shape.lineTo(point.x, point.y);
  }
  shape.closePath();

  const extrudeDepth = Math.max(0.02, thickness - bevel * 2);
  const geometry = createExtrudedGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 4,
    steps: 1,
  });
  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    geometry.translate(0, 0, -(geometry.boundingBox.min.z + geometry.boundingBox.max.z) / 2);
  }
  normalizeSmoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Soft ridge roll following a straight roof peak along Z. */
export function createRidgeCapGeometry(length: number, radius: number): BufferGeometry {
  if (!(length > 0) || !(radius > 0)) {
    throw new RangeError('Ridge cap length and radius must be positive.');
  }
  const curve = new LineCurve3(new Vector3(0, 0, -length / 2), new Vector3(0, 0, length / 2));
  return createSweepGeometry(curve, {
    tubularSegments: 12,
    radialSegments: 8,
    radius: (t) => radius * (0.84 + 0.16 * Math.sin(Math.PI * t)),
  });
}

/**
 * Samples a quadratic gable/vault curve from left eave over the ridge to the
 * right eave. Greenhouse ribs and other roof trims reuse this exact profile.
 */
export function sampleCurvedRoofProfile(options: {
  width: number;
  rise: number;
  eaveOverhang?: number;
  controlX?: number;
  controlY?: number;
  samples?: number;
}): Vector2[] {
  const halfWidth = options.width / 2 + (options.eaveOverhang ?? 0.32);
  const controlX = options.controlX ?? 0.52;
  const controlY = options.controlY ?? 0.28;
  const samples = Math.max(4, Math.floor(options.samples ?? 24));
  const left = new QuadraticBezier(
    new Vector2(-halfWidth, 0),
    new Vector2(-halfWidth * controlX, options.rise * controlY),
    new Vector2(0, options.rise),
  );
  const right = new QuadraticBezier(
    new Vector2(0, options.rise),
    new Vector2(halfWidth * controlX, options.rise * controlY),
    new Vector2(halfWidth, 0),
  );
  const points: Vector2[] = [];
  for (let index = 0; index <= samples; index += 1) {
    points.push(left.point(index / samples));
  }
  for (let index = 1; index <= samples; index += 1) {
    points.push(right.point(index / samples));
  }
  return points;
}

class QuadraticBezier {
  constructor(
    private readonly start: Vector2,
    private readonly control: Vector2,
    private readonly end: Vector2,
  ) {}

  point(t: number): Vector2 {
    const inverse = 1 - t;
    return new Vector2(
      inverse * inverse * this.start.x + 2 * inverse * t * this.control.x + t * t * this.end.x,
      inverse * inverse * this.start.y + 2 * inverse * t * this.control.y + t * t * this.end.y,
    );
  }
}

export function createCurvedSweepFromPoints(points: readonly Vector3[], radius: number): BufferGeometry {
  if (points.length < 2 || !(radius > 0)) {
    throw new RangeError('Curved sweep needs at least two points and a positive radius.');
  }
  const curve = new CatmullRomCurve3(points.map((point) => point.clone()), false, 'centripetal');
  return createSweepGeometry(curve, {
    tubularSegments: Math.max(12, (points.length - 1) * 2),
    radialSegments: 6,
    radius,
  });
}
