import { CatmullRomCurve3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  applyPlanarUv,
  applyVerticalGradient,
  BufferGeometryBuilder,
  createExtrudedGeometry,
  createLatheGeometry,
  createParametricSurfaceGeometry,
  createRoundedShape,
  createSweepGeometry,
  optimizeGeometry,
} from '../../src/geometry';

describe('procedural geometry toolkit', () => {
  it('samples parametric surfaces with UVs, colors, normals, and bounds', () => {
    const geometry = createParametricSurfaceGeometry({
      uSegments: 4,
      vSegments: 3,
      uMin: -1,
      uMax: 1,
      vMin: -1,
      vMax: 1,
      position: (u, v, target) => target.set(u, v, 0.25 * (u * u - v * v)),
      color: (u, v, target) => target.setRGB((u + 1) / 2, (v + 1) / 2, 0.5),
    });

    expect(geometry.getAttribute('position').count).toBe(20);
    expect(geometry.getAttribute('uv').count).toBe(20);
    expect(geometry.getAttribute('color').count).toBe(20);
    expect(geometry.getAttribute('normal').count).toBe(20);
    expect(geometry.getIndex()?.count).toBe(72);
    expect(geometry.boundingBox?.min.x).toBeCloseTo(-1);
    expect(geometry.boundingBox?.max.x).toBeCloseTo(1);
    expect(geometry.boundingBox?.max.y).toBeCloseTo(1);

    const normals = geometry.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      expect(Number.isFinite(normals.getX(index))).toBe(true);
      expect(Number.isFinite(normals.getY(index))).toBe(true);
      expect(normals.getZ(index)).toBeGreaterThan(0.8);
    }
  });

  it('assembles indexed geometry and validates attribute completeness', () => {
    const builder = new BufferGeometryBuilder();
    const a = builder.addVertex({ position: [0, 0, 0], uv: [0, 0] });
    const b = builder.addVertex({ position: [1, 0, 0], uv: [1, 0] });
    const c = builder.addVertex({ position: [0, 1, 0], uv: [0, 1] });
    builder.addTriangle(a, b, c);
    const geometry = builder.build();
    expect(geometry.getIndex()?.count).toBe(3);
    expect(geometry.getAttribute('normal').count).toBe(3);

    const invalid = new BufferGeometryBuilder();
    invalid.addVertex({ position: [0, 0, 0], normal: [0, 0, 1] });
    invalid.addVertex({ position: [1, 0, 0] });
    expect(() => invalid.build()).toThrow(/normal/i);
    expect(() => new BufferGeometryBuilder().build()).toThrow(/no vertices/i);
  });

  it('sweeps a variable radius cross-section along a curved path', () => {
    const curve = new CatmullRomCurve3([
      new Vector3(0, 0, 0),
      new Vector3(0.6, 1.1, 0.2),
      new Vector3(0.1, 2.2, 0),
    ]);
    const geometry = createSweepGeometry(curve, {
      tubularSegments: 10,
      radialSegments: 6,
      radius: (t) => 0.16 + t * 0.08,
    });

    expect(geometry.getAttribute('position').count).toBe(77);
    expect(geometry.getIndex()?.count).toBe(360);
    expect(geometry.boundingBox?.max.y ?? 0).toBeGreaterThan(2.2);
    expect(geometry.boundingBox?.max.y ?? 0).toBeLessThan(2.5);
    const normals = geometry.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      expect(Number.isFinite(normals.getX(index) + normals.getY(index) + normals.getZ(index))).toBe(true);
    }
  });

  it('revolves profiles and extrudes rounded shapes', () => {
    const lathe = createLatheGeometry(
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0.6, 1.3],
        [0, 1.4],
      ],
      { segments: 16 },
    );
    expect(lathe.getAttribute('position').count).toBeGreaterThan(50);
    expect(lathe.boundingBox?.max.x).toBeCloseTo(1, 1);

    const shape = createRoundedShape(2, 1.4, 3, 32);
    const extruded = applyPlanarUv(createExtrudedGeometry(shape, { depth: 0.4 }));
    expect(extruded.getAttribute('uv').count).toBe(extruded.getAttribute('position').count);
    expect(extruded.boundingBox?.max.x ?? 0).toBeGreaterThan(0.9);
    expect(extruded.boundingBox?.max.y ?? 0).toBeGreaterThan(0.6);
  });

  it('bakes gradients and can weld generated geometry', () => {
    const geometry = createParametricSurfaceGeometry({
      uSegments: 2,
      vSegments: 2,
      position: (u, v, target) => target.set(u, v, 0),
    });
    applyVerticalGradient(geometry, [
      { offset: 0, color: '#000000' },
      { offset: 1, color: '#ffffff' },
    ]);
    const colors = geometry.getAttribute('color');
    expect(colors.count).toBe(geometry.getAttribute('position').count);
    expect(colors.getX(0)).toBeLessThan(colors.getX(colors.count - 1));

    const optimized = optimizeGeometry(geometry);
    expect(optimized.getAttribute('position').count).toBeGreaterThan(0);
    expect(optimized.boundingBox).not.toBeNull();
  });
});
