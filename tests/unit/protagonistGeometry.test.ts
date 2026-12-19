import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createDomeGeometry } from '../../src/characters/geometry/dome';
import {
  createGarmentShellGeometry,
  createRadialLoftGeometry,
  radialLoftFrontPoint,
  radialLoftSurfacePoint,
  radialRingBackPoint,
  sampleRadialRing,
  type RadialLoftRing,
} from '../../src/characters/geometry/radialLoft';
import { validateGeometry } from '../../src/geometry';

const profile: readonly RadialLoftRing[] = [
  { y: 0, radiusX: 0.4, radiusZ: 0.3, exponent: 2 },
  { y: 0.5, radiusX: 0.6, radiusZ: 0.5, centerZ: 0.05, exponent: 2 },
  { y: 1, radiusX: 0.4, radiusZ: 0.3, exponent: 2 },
];

describe('character loft and dome geometry', () => {
  it('lofts capped organic volumes with valid UVs, normals, colors, and bounds', () => {
    const geometry = createRadialLoftGeometry({
      profile,
      radialSegments: 28,
      subdivisions: 2,
      capTop: true,
      capBottom: true,
      color: (target, point) => {
        target.set(point.y < 0.5 ? '#ffccaa' : '#ffeecc');
      },
    });
    const report = validateGeometry(geometry);
    expect(report.valid).toBe(true);
    expect(report.unitNormals).toBe(true);
    expect(report.unitRangeUvs).toBe(true);
    expect(report.attributes).toContain('color');
    expect(geometry.boundingBox?.min.y ?? -1).toBeCloseTo(0, 5);
    expect(geometry.boundingBox?.max.y ?? 0).toBeCloseTo(1, 5);
    expect(geometry.boundingBox?.max.x ?? 0).toBeCloseTo(0.6, 2);
    expect(geometry.boundingBox?.min.x ?? 0).toBeCloseTo(-0.6, 2);
    const colors = geometry.getAttribute('color');
    expect(colors.count).toBe(geometry.getAttribute('position').count);
    expect(colors.getY(0)).not.toBe(colors.getY(colors.count - 1));
  });

  it('evaluates front/back surface points on elliptical and superelliptical rings', () => {
    const ring = sampleRadialRing(profile, 0.5);
    expect(ring.rx).toBeCloseTo(0.6, 6);
    expect(ring.rz).toBeCloseTo(0.5, 6);
    expect(ring.cz).toBeCloseTo(0.05, 6);
    const front = radialLoftFrontPoint(profile, 0.5, 0);
    expect(front?.z).toBeCloseTo(0.55, 6);
    const back = radialRingBackPoint(ring, 0);
    expect(back?.z).toBeCloseTo(-0.45, 6);
    const side = radialLoftSurfacePoint(ring, Math.PI / 2);
    expect(side.x).toBeCloseTo(0, 6);
    expect(side.z).toBeCloseTo(0.55, 6);
    expect(radialLoftFrontPoint(profile, 0.5, 5)).toBeNull();
  });

  it('creates an open garment shell with an angle-dependent neckline', () => {
    const shell = createGarmentShellGeometry({
      profile,
      bottomY: 0.1,
      topY: (theta) => 0.55 + 0.08 * Math.sin(theta),
      radialSegments: 32,
      rows: 10,
      color: (target: Color, point: Vector3) => {
        target.setRGB(point.y, point.y * 0.5, 0.2);
      },
    });
    const report = validateGeometry(shell);
    expect(report.valid).toBe(true);
    expect(shell.boundingBox?.min.y ?? 0).toBeCloseTo(0.1, 3);
    expect(shell.boundingBox?.max.y ?? 0).toBeGreaterThan(0.62);
    expect(shell.getAttribute('color').count).toBe(shell.getAttribute('position').count);
  });

  it('rejects malformed loft profiles and builds valid layered dome caps', () => {
    expect(() =>
      createRadialLoftGeometry({
        profile: [
          { y: 1, radiusX: 1, radiusZ: 1 },
          { y: 0.5, radiusX: 1, radiusZ: 1 },
        ],
      }),
    ).toThrow(RangeError);
    expect(() => sampleRadialRing([], 0)).toThrow(RangeError);
    expect(() => createDomeGeometry({ radiusX: 0, radiusY: 1, depth: 1 })).toThrow(RangeError);

    const iris = createDomeGeometry({
      radiusX: 0.041,
      radiusY: 0.048,
      depth: 0.0085,
      segments: 24,
      rings: 8,
      colors: { center: '#ffe6a3', mid: '#48b89e', edge: '#1c6872', midOffset: 0.42 },
    });
    const report = validateGeometry(iris);
    expect(report.valid).toBe(true);
    expect(report.unitNormals).toBe(true);
    expect(report.attributes).toContain('color');
    expect(iris.boundingBox?.max.z ?? 0).toBeCloseTo(0.0085, 6);
    expect(iris.boundingBox?.max.x ?? 0).toBeCloseTo(0.041, 5);
    const colors = iris.getAttribute('color');
    expect(colors.getX(0)).not.toBe(colors.getX(colors.count - 1));
  });
});
