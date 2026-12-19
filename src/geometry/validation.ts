import type { BufferGeometry } from 'three';

export interface GeometryValidationOptions {
  normalTolerance?: number;
  uvRange?: readonly [number, number];
  uvTolerance?: number;
}

export interface GeometryValidationReport {
  readonly valid: boolean;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly attributes: readonly string[];
  readonly hasNormals: boolean;
  readonly hasUvs: boolean;
  readonly finitePositions: boolean;
  readonly finiteNormals: boolean;
  readonly unitNormals: boolean;
  readonly finiteUvs: boolean;
  readonly unitRangeUvs: boolean;
  readonly validIndices: boolean;
  readonly boundsFinite: boolean;
  readonly issues: readonly string[];
}

/**
 * Structural mesh validation for generated assets. It checks attribute
 * finiteness, normal length, normalized UV range, index bounds, and bounds.
 */
export function validateGeometry(
  geometry: BufferGeometry,
  options: GeometryValidationOptions = {},
): GeometryValidationReport {
  const issues: string[] = [];
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const index = geometry.getIndex();
  const vertexCount = position?.count ?? 0;
  const triangleCount = Math.floor((index ? index.count : vertexCount) / 3);
  const normalTolerance = options.normalTolerance ?? 0.18;
  const [uvMin, uvMax] = options.uvRange ?? [0, 1];
  const uvTolerance = options.uvTolerance ?? 0.01;

  let finitePositions = vertexCount > 0;
  let finiteNormals = Boolean(normal);
  let unitNormals = Boolean(normal);
  let finiteUvs = Boolean(uv);
  let unitRangeUvs = Boolean(uv);
  let validIndices = true;
  let boundsFinite = true;

  if (!position) {
    issues.push('missing position attribute');
  } else {
    for (let i = 0; i < position.count; i += 1) {
      if (![position.getX(i), position.getY(i), position.getZ(i)].every(Number.isFinite)) {
        finitePositions = false;
        issues.push(`non-finite position at vertex ${i}`);
        break;
      }
    }
  }

  if (!normal) {
    issues.push('missing normal attribute');
  } else {
    for (let i = 0; i < normal.count; i += 1) {
      const x = normal.getX(i);
      const y = normal.getY(i);
      const z = normal.getZ(i);
      if (![x, y, z].every(Number.isFinite)) {
        finiteNormals = false;
        issues.push(`non-finite normal at vertex ${i}`);
        break;
      }
      const length = Math.hypot(x, y, z);
      if (Math.abs(length - 1) > normalTolerance) {
        unitNormals = false;
        issues.push(`non-unit normal at vertex ${i}: length ${length.toFixed(4)}`);
        break;
      }
    }
  }

  if (!uv) {
    issues.push('missing uv attribute');
  } else {
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (![u, v].every(Number.isFinite)) {
        finiteUvs = false;
        issues.push(`non-finite uv at vertex ${i}`);
        break;
      }
      if (u < uvMin - uvTolerance || u > uvMax + uvTolerance || v < uvMin - uvTolerance || v > uvMax + uvTolerance) {
        unitRangeUvs = false;
        issues.push(`uv out of [${uvMin}, ${uvMax}] at vertex ${i}: (${u.toFixed(3)}, ${v.toFixed(3)})`);
        break;
      }
    }
  }

  if (index) {
    for (let i = 0; i < index.count; i += 1) {
      const value = index.getX(i);
      if (!Number.isInteger(value) || value < 0 || value >= vertexCount) {
        validIndices = false;
        issues.push(`invalid index ${value} at position ${i}`);
        break;
      }
    }
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box || ![box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite)) {
    boundsFinite = false;
    issues.push('bounds are not finite');
  } else if (box.min.x > box.max.x || box.min.y > box.max.y || box.min.z > box.max.z) {
    boundsFinite = false;
    issues.push('bounds are inverted');
  }
  if (vertexCount === 0) issues.push('geometry has no vertices');
  if (triangleCount === 0) issues.push('geometry has no triangles');

  return Object.freeze({
    valid: issues.length === 0,
    vertexCount,
    triangleCount,
    attributes: Object.freeze(Object.keys(geometry.attributes).sort()),
    hasNormals: Boolean(normal),
    hasUvs: Boolean(uv),
    finitePositions,
    finiteNormals,
    unitNormals,
    finiteUvs,
    unitRangeUvs,
    validIndices,
    boundsFinite,
    issues: Object.freeze(issues),
  });
}
