import { Box3, CatmullRomCurve3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  applyVerticalGradient,
  createArchedSlabGeometry,
  createBotanicalSurfaceGeometry,
  createBranchGeometry,
  createBranchingGeometry,
  createCurvedGableRoofGeometry,
  createGablePanelGeometry,
  createLatheGeometry,
  createOrganicBlobGeometry,
  createRidgeCapGeometry,
  createRoundedFootprintGeometry,
  createRoundedSlabGeometry,
  createSweepGeometry,
  deformGeometry,
  generateBranchPaths,
  normalizeSmoothNormals,
  normalizeUvBounds,
  sampleCurvedRoofProfile,
  validateGeometry,
} from '../../src/geometry';
import { SeededRandom } from '../../src/utilities/SeededRandom';
import { fractalNoise2D, valueNoise3D } from '../../src/utilities/noise';

describe('M1 geometry expansion', () => {
  it('provides deterministic bounded value and fractal noise', () => {
    expect(valueNoise3D(1.25, 2.5, -0.75, 4)).toBe(valueNoise3D(1.25, 2.5, -0.75, 4));
    expect(valueNoise3D(1.25, 2.5, -0.75, 4)).toBeGreaterThanOrEqual(0);
    expect(valueNoise3D(1.25, 2.5, -0.75, 4)).toBeLessThanOrEqual(1);
    expect(fractalNoise2D(2.1, 0.7, { octaves: 4, seed: 9 })).toBeGreaterThanOrEqual(0);
    expect(fractalNoise2D(2.1, 0.7, { octaves: 4, seed: 9 })).toBeLessThanOrEqual(1);
    expect(fractalNoise2D(2.1, 0.7, { octaves: 4, seed: 9 })).not.toBe(
      fractalNoise2D(2.1, 0.7, { octaves: 4, seed: 10 }),
    );
  });

  it('deforms geometry and repairs finite unit normals', () => {
    const geometry = createRoundedSlabGeometry({ width: 1, height: 0.8, depth: 0.2, segments: 20 });
    const before = geometry.boundingBox?.clone() ?? new Box3();
    deformGeometry(geometry, (vertex) => {
      vertex.x += Math.sin(vertex.y * 4) * 0.08;
      vertex.z *= 1.15;
    });
    normalizeSmoothNormals(geometry);
    const report = validateGeometry(geometry);
    expect(report.valid).toBe(true);
    expect(geometry.boundingBox?.max.z ?? 0).toBeGreaterThan(before.max.z);
  });

  it('builds organic blobs with custom UVs, colors, smooth normals, and finite bounds', () => {
    const blob = createOrganicBlobGeometry({
      radius: 0.8,
      widthSegments: 14,
      heightSegments: 9,
      lobes: 6,
      lobeAmplitude: 0.14,
      noiseAmplitude: 0.08,
      seed: 12,
    });
    applyVerticalGradient(blob, [
      { offset: 0, color: '#4d9f88' },
      { offset: 1, color: '#e7ffd0' },
    ]);
    const report = validateGeometry(blob);
    expect(report.valid).toBe(true);
    expect(report.hasUvs).toBe(true);
    expect(report.unitNormals).toBe(true);
    expect(report.unitRangeUvs).toBe(true);
    expect(report.attributes).toContain('color');
    expect(blob.boundingBox?.max.y ?? 0).toBeGreaterThan(0.55);
    expect(blob.boundingBox?.min.y ?? 0).toBeLessThan(-0.55);
  });

  it('generates curved botanical surfaces with gradient colors and ruffles', () => {
    const leaf = createBotanicalSurfaceGeometry({
      length: 0.62,
      halfWidth: 0.18,
      arch: 0.2,
      tipLift: 0.08,
      cup: 0.55,
      ruffleFrequency: 5,
      ruffleAmount: 0.12,
      colors: { base: '#3f927d', tip: '#9be3ad', rim: '#e4ffd1' },
    });
    const report = validateGeometry(leaf);
    expect(report.valid).toBe(true);
    expect(report.attributes).toContain('color');
    expect(report.attributes).toContain('uv');
    expect(leaf.boundingBox?.max.z ?? 0).toBeCloseTo(0.62, 3);
    expect(() => createBotanicalSurfaceGeometry({ length: 0, halfWidth: 0.2 })).toThrow(RangeError);
  });

  it('creates deterministic organic branching paths and tapered swept geometry', () => {
    const options = {
      length: 1.7,
      radius: 0.2,
      maxDepth: 2,
      childrenMin: 2,
      childrenMax: 3,
      spread: 0.9,
    } as const;
    const firstPaths = generateBranchPaths(options, new SeededRandom('branch-test'));
    const secondPaths = generateBranchPaths(options, new SeededRandom('branch-test'));
    expect(firstPaths.length).toBe(secondPaths.length);
    expect(firstPaths.length).toBeGreaterThan(6);
    expect(firstPaths.map((path) => path.depth)).toEqual(secondPaths.map((path) => path.depth));
    expect(firstPaths[0]?.points[1]?.x).toBeCloseTo(secondPaths[0]?.points[1]?.x ?? Number.NaN, 12);

    const geometries = createBranchingGeometry(firstPaths, { tubularSegments: 7, radialSegments: 5 });
    expect(geometries).toHaveLength(firstPaths.length);
    for (const geometry of geometries) {
      const report = validateGeometry(geometry);
      expect(report.valid).toBe(true);
      expect(report.unitNormals).toBe(true);
      expect(report.unitRangeUvs).toBe(true);
    }
    expect(geometries[0]?.boundingBox?.max.y ?? 0).toBeGreaterThan(0.8);
    expect(() => createBranchGeometry({ points: [new Vector3()], radiusStart: 1, radiusEnd: 0.1, depth: 0 })).toThrow(
      RangeError,
    );
  });

  it('revolves and sweeps closed-form profiles with valid texture coordinates', () => {
    const bell = createLatheGeometry(
      [
        [0, 0],
        [1, 0],
        [1.08, 0.15],
        [0.7, 0.6],
        [0, 1],
      ],
      { segments: 24 },
    );
    expect(validateGeometry(bell).valid).toBe(true);

    const curve = new CatmullRomCurve3([
      new Vector3(-0.3, 0, 0),
      new Vector3(0, 0.4, 0.1),
      new Vector3(0.32, 0.1, 0),
    ]);
    const swept = createSweepGeometry(curve, {
      tubularSegments: 14,
      radialSegments: 7,
      radius: (t) => 0.04 + Math.sin(Math.PI * t) * 0.025,
    });
    const report = validateGeometry(swept);
    expect(report.valid).toBe(true);
    expect(report.unitRangeUvs).toBe(true);
  });

  it('builds beveled rounded solids and arched frames with normalized UVs', () => {
    const footprint = createRoundedFootprintGeometry({
      width: 3.2,
      depth: 2.4,
      height: 1.8,
      exponent: 4.2,
      bevel: 0.1,
    });
    expect(footprint.boundingBox?.min.y ?? -1).toBeCloseTo(0, 5);
    expect(footprint.boundingBox?.max.y ?? 0).toBeGreaterThan(1.7);
    expect(validateGeometry(footprint).valid).toBe(true);

    const slab = createRoundedSlabGeometry({ width: 1.4, height: 0.5, depth: 0.14, bevel: 0.03 });
    expect(Math.abs((slab.boundingBox?.min.z ?? 0) + (slab.boundingBox?.max.z ?? 0))).toBeLessThan(0.01);
    expect(validateGeometry(slab).valid).toBe(true);

    const solidArch = createArchedSlabGeometry({
      width: 0.8,
      height: 1.1,
      archHeight: 0.35,
      depth: 0.1,
      bevel: 0.02,
    });
    expect(validateGeometry(solidArch).valid).toBe(true);
    const frame = createArchedSlabGeometry({
      width: 0.8,
      height: 1.1,
      archHeight: 0.35,
      depth: 0.14,
      frameThickness: 0.1,
    });
    expect(validateGeometry(frame).valid).toBe(true);
    expect(frame.getAttribute('position').count).not.toBe(solidArch.getAttribute('position').count);
  });

  it('creates curved gable roofs, clipped gable panels, and ridge details', () => {
    const roof = createCurvedGableRoofGeometry({
      width: 3.2,
      depth: 2.6,
      rise: 1.2,
      thickness: 0.17,
      eaveOverhang: 0.36,
      bevel: 0.025,
    });
    const report = validateGeometry(roof);
    expect(report.valid).toBe(true);
    expect(roof.boundingBox?.max.y ?? 0).toBeGreaterThan(1.15);
    expect(roof.boundingBox?.min.y ?? 0).toBeLessThan(0);

    const panel = createGablePanelGeometry({ width: 3.2, rise: 1.2, eaveOverhang: 0.36, thickness: 0.12 });
    expect(validateGeometry(panel).valid).toBe(true);
    expect(panel.boundingBox?.max.y ?? 0).toBeCloseTo(1.2, 1);

    const profile = sampleCurvedRoofProfile({ width: 3.2, rise: 1.2, eaveOverhang: 0.36, samples: 8 });
    expect(profile.length).toBe(17);
    expect(profile[0]?.x ?? 0).toBeLessThan(-1.9);
    expect(profile[8]?.y ?? 0).toBeCloseTo(1.2, 5);

    const ridge = createRidgeCapGeometry(2.8, 0.1);
    expect(validateGeometry(ridge).valid).toBe(true);
    expect(ridge.boundingBox?.max.z ?? 0).toBeCloseTo(1.4, 1);
  });

  it('normalizes raw UVs and reports invalid geometry clearly', () => {
    const blob = createOrganicBlobGeometry({ radius: 1, widthSegments: 8, heightSegments: 5 });
    const uv = blob.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(index, uv.getX(index) * 4 - 1.5, uv.getY(index) * 3 - 0.5);
    }
    expect(validateGeometry(blob).unitRangeUvs).toBe(false);
    normalizeUvBounds(blob);
    expect(validateGeometry(blob).unitRangeUvs).toBe(true);

    const broken = blob.clone();
    broken.getAttribute('position').setXYZ(0, Number.NaN, 0, 0);
    const report = validateGeometry(broken);
    expect(report.valid).toBe(false);
    expect(report.finitePositions).toBe(false);
    expect(report.issues.some((issue) => issue.includes('non-finite position'))).toBe(true);
  });
});
