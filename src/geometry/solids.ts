import { Path, Shape, type BufferGeometry } from 'three';
import { createExtrudedGeometry } from './extrude';
import { createRoundedShape } from './rounded';

export interface RoundedFootprintOptions {
  width: number;
  depth: number;
  height: number;
  exponent?: number;
  segments?: number;
  bevel?: number;
  bevelSegments?: number;
}

/**
 * Vertical architectural solid from a rounded superellipse footprint. The
 * extrusion is rotated upright and normalized so its base sits at y = 0.
 */
export function createRoundedFootprintGeometry(options: RoundedFootprintOptions): BufferGeometry {
  const { width, depth, height } = options;
  if (!(width > 0) || !(depth > 0) || !(height > 0)) {
    throw new RangeError('Rounded footprint dimensions must be positive.');
  }
  const bevel = options.bevel ?? 0.08;
  const shape = createRoundedShape(width, depth, options.exponent ?? 4.2, options.segments ?? 48);
  const geometry = createExtrudedGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: options.bevelSegments ?? 3,
    curveSegments: 4,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    geometry.translate(0, -geometry.boundingBox.min.y, 0);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface RoundedSlabOptions {
  width: number;
  height: number;
  depth: number;
  exponent?: number;
  segments?: number;
  bevel?: number;
  bevelSegments?: number;
}

/**
 * Centered beveled plaque/bar in the XY plane extruded symmetrically along Z.
 * Used for trim, signboards, window muntins, planks, and architectural detail.
 */
export function createRoundedSlabGeometry(options: RoundedSlabOptions): BufferGeometry {
  const { width, height, depth } = options;
  if (!(width > 0) || !(height > 0) || !(depth > 0)) {
    throw new RangeError('Rounded slab dimensions must be positive.');
  }
  const bevel = options.bevel ?? Math.min(0.035, depth * 0.25);
  const shape = createRoundedShape(width, height, options.exponent ?? 4.2, options.segments ?? 24);
  const geometry = createExtrudedGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: options.bevelSegments ?? 2,
    curveSegments: 4,
  });
  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    const center = (geometry.boundingBox.min.z + geometry.boundingBox.max.z) / 2;
    geometry.translate(0, 0, -center);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export interface ArchedShapeOptions {
  width: number;
  height: number;
  /** Height of the curved cap. Defaults to a semicircular cap. */
  archHeight?: number;
  /** Inset used for window/door openings. */
  inset?: number;
}

/** Rounded-top opening outline with its bottom edge at y = 0. */
export function createArchedShape(options: ArchedShapeOptions): Shape {
  const { width, height } = options;
  const inset = options.inset ?? 0;
  const w = width - inset * 2;
  const h = height - inset;
  if (!(w > 0) || !(h > 0)) {
    throw new RangeError('Arched shape requires positive dimensions after inset.');
  }
  const arch = Math.min(h, options.archHeight ?? w / 2);
  const half = w / 2;
  const spring = h - arch;
  const shape = new Shape();
  shape.moveTo(-half, inset);
  shape.lineTo(half, inset);
  shape.lineTo(half, spring);
  shape.quadraticCurveTo(half, h, 0, h);
  shape.quadraticCurveTo(-half, h, -half, spring);
  shape.closePath();
  return shape;
}

export function createArchedPath(options: ArchedShapeOptions): Path {
  const source = createArchedShape(options);
  const path = new Path();
  const points = source.getPoints(20);
  const first = points[0];
  if (!first) return path;
  path.moveTo(first.x, first.y);
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (point) path.lineTo(point.x, point.y);
  }
  path.closePath();
  return path;
}

export interface ArchedSlabOptions extends ArchedShapeOptions {
  depth: number;
  bevel?: number;
  bevelSegments?: number;
  /** When set, extrudes a frame ring rather than a solid panel. */
  frameThickness?: number;
}

export function createArchedSlabGeometry(options: ArchedSlabOptions): BufferGeometry {
  if (!(options.depth > 0)) throw new RangeError('Arched slab depth must be positive.');
  const shape = createArchedShape(options);
  if (options.frameThickness && options.frameThickness > 0) {
    const innerInset = options.inset !== undefined ? options.inset + options.frameThickness : options.frameThickness;
    shape.holes.push(
      createArchedPath({
        width: options.width,
        height: options.height,
        archHeight: options.archHeight,
        inset: innerInset,
      }),
    );
  }
  const bevel = options.bevel ?? 0;
  const normalized = createExtrudedGeometry(shape, {
    depth: options.depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: options.bevelSegments ?? 2,
    curveSegments: 10,
    steps: 1,
  });
  normalized.computeBoundingBox();
  if (normalized.boundingBox) {
    normalized.translate(0, 0, -(normalized.boundingBox.min.z + normalized.boundingBox.max.z) / 2);
  }
  normalized.computeBoundingBox();
  normalized.computeBoundingSphere();
  return normalized;
}
