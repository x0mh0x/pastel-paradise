import { CatmullRomCurve3, Vector3, type Group } from 'three';
import {
  applyVerticalGradient,
  createArchedSlabGeometry,
  createBotanicalSurfaceGeometry,
  createCurvedGableRoofGeometry,
  createLatheGeometry,
  createMatrix,
  createOrganicBlobGeometry,
  createRoundedFootprintGeometry,
  createSweepGeometry,
} from '../../geometry';
import { defineProceduralAsset } from '../defineProceduralAsset';
import { MeshComposer } from '../MeshComposer';

export interface GeometryStudyConfig {
  boardTint: string;
  accentA: string;
  accentB: string;
}

export const GEOMETRY_STUDY_LABELS = Object.freeze([
  'Swept curve',
  'Organic blob',
  'Botanical surface',
  'Lathe spindle',
  'Beveled arch',
  'Curved roof shell',
]);

export const geometryStudyDefaults: Readonly<GeometryStudyConfig> = Object.freeze({
  boardTint: '#e9e2ff',
  accentA: '#ff9fc5',
  accentB: '#8fd7e8',
});

export const geometryStudyAsset = defineProceduralAsset<GeometryStudyConfig>({
  kind: 'exhibit.geometry-study',
  displayName: 'Geometry Studies',
  revision: 1,
  tags: ['exhibit', 'm1', 'geometry', 'validation-garden'],
  defaultConfig: geometryStudyDefaults,
  build(config, context): Group {
    const composer = new MeshComposer(context.resources);
    const boardMaterial = context.materials.getPreset(`study-board:${config.boardTint}`, 'ceramic', {
      color: config.boardTint,
      roughness: 0.38,
      clearcoat: 0.42,
    });
    const coasterMaterial = context.materials.getPreset('study-coasters', 'paintedWood', {
      color: '#fffaf2',
      roughness: 0.4,
      clearcoat: 0.3,
    });
    const metalMaterial = context.materials.getPreset('study-metal', 'decorativeMetal', {
      color: '#f2c96d',
    });
    const leafMaterial = context.materials.getPreset('study-leaf', 'leaf', {
      color: '#ffffff',
      vertexColors: true,
    });
    const petalMaterial = context.materials.getPreset('study-petal', 'petal', {
      color: '#ffffff',
      vertexColors: true,
    });
    const ceramicMaterial = context.materials.getPreset('study-ceramic', 'ceramic', {
      color: config.accentB,
      roughness: 0.28,
      clearcoat: 0.6,
    });
    const archMaterial = context.materials.getPreset(`study-arch:${config.accentA}`, 'paintedWood', {
      color: config.accentA,
      roughness: 0.42,
      clearcoat: 0.3,
    });
    const roofMaterial = context.materials.getPreset('study-roof', 'roofTile', {
      color: '#ffffff',
      vertexColors: true,
    });

    const board = createRoundedFootprintGeometry({
      width: 3.3,
      depth: 1.42,
      height: 0.18,
      exponent: 4.5,
      segments: 52,
      bevel: 0.06,
    });
    composer.add(board, boardMaterial);
    const coaster = createLatheGeometry(
      [
        [0, 0],
        [0.235, 0],
        [0.255, 0.018],
        [0.245, 0.04],
        [0, 0.045],
      ],
      { segments: 24 },
    );
    const slots: readonly [number, number][] = [
      [-1.02, -0.3],
      [0, -0.3],
      [1.02, -0.3],
      [-1.02, 0.3],
      [0, 0.3],
      [1.02, 0.3],
    ];
    for (const [x, z] of slots) {
      composer.add(coaster, coasterMaterial, createMatrix({ position: [x, 0.18 + 0.012, z] }));
    }
    const top = 0.18 + 0.012 + 0.045;

    // 1. Swept curve — variable radius ribbon of polished metal.
    const sweepCurve = new CatmullRomCurve3([
      new Vector3(-0.18, 0, 0),
      new Vector3(-0.13, 0.16, 0.04),
      new Vector3(0.02, 0.31, 0),
      new Vector3(0.17, 0.19, -0.04),
      new Vector3(0.08, 0.035, 0.015),
    ]);
    const swept = createSweepGeometry(sweepCurve, {
      tubularSegments: 24,
      radialSegments: 8,
      radius: (t) => 0.036 + 0.018 * Math.sin(Math.PI * t) + 0.008 * Math.sin(Math.PI * 3 * t),
    });
    composer.add(swept, metalMaterial, createMatrix({ position: [slots[0]?.[0] ?? 0, top, slots[0]?.[1] ?? 0] }));

    // 2. Organic blob — sculpted foliage volume with baked gradient.
    const blob = createOrganicBlobGeometry({
      radius: 0.18,
      widthSegments: 16,
      heightSegments: 10,
      lobes: 6,
      lobeAmplitude: 0.15,
      noiseAmplitude: 0.1,
      verticalSquash: 0.92,
      seed: 17,
    });
    applyVerticalGradient(blob, [
      { offset: 0, color: '#4aa98e' },
      { offset: 0.5, color: '#85d7ad' },
      { offset: 1, color: '#e7f8bf' },
    ]);
    composer.add(blob, leafMaterial, createMatrix({ position: [slots[1]?.[0] ?? 0, top + 0.16, slots[1]?.[1] ?? 0] }));

    // 3. Botanical surface — cupped ruffled petal.
    const botanical = createBotanicalSurfaceGeometry({
      length: 0.38,
      halfWidth: 0.15,
      arch: 0.16,
      tipLift: 0.08,
      cup: 0.6,
      baseWidth: 0.08,
      profilePower: 0.7,
      ruffleFrequency: 5,
      ruffleAmount: 0.09,
      uSegments: 18,
      vSegments: 10,
      colors: { base: '#fff1e6', tip: config.accentA, rim: '#ffe0f0' },
    });
    composer.add(
      botanical,
      petalMaterial,
      createMatrix({
        position: [slots[2]?.[0] ?? 0, top + 0.02, (slots[2]?.[1] ?? 0) - 0.12],
        rotation: [0.42, -0.45, 0.1],
      }),
    );

    // 4. Lathed spindle — turned ceramic finial.
    const spindle = createLatheGeometry(
      [
        [0, 0],
        [0.11, 0],
        [0.125, 0.035],
        [0.08, 0.085],
        [0.055, 0.14],
        [0.09, 0.2],
        [0.105, 0.25],
        [0.07, 0.31],
        [0.035, 0.34],
        [0.05, 0.375],
        [0, 0.41],
      ],
      { segments: 24 },
    );
    composer.add(spindle, ceramicMaterial, createMatrix({ position: [slots[3]?.[0] ?? 0, top, slots[3]?.[1] ?? 0] }));

    // 5. Beveled arch — extruded rounded-top architectural shape.
    const arch = createArchedSlabGeometry({
      width: 0.3,
      height: 0.42,
      archHeight: 0.15,
      depth: 0.095,
      bevel: 0.028,
      bevelSegments: 3,
    });
    composer.add(
      arch,
      archMaterial,
      createMatrix({ position: [slots[4]?.[0] ?? 0, top + 0.015, slots[4]?.[1] ?? 0] }),
    );

    // 6. Curved roof shell — closed beveled vault sample.
    const roof = createCurvedGableRoofGeometry({
      width: 0.46,
      depth: 0.32,
      rise: 0.24,
      thickness: 0.065,
      eaveOverhang: 0.055,
      controlX: 0.52,
      controlY: 0.32,
      bevel: 0.014,
      curveSegments: 14,
    });
    applyVerticalGradient(roof, [
      { offset: 0, color: '#c98ce0' },
      { offset: 0.5, color: '#dab3ff' },
      { offset: 1, color: '#ffe4f4' },
    ]);
    composer.add(
      roof,
      roofMaterial,
      createMatrix({ position: [slots[5]?.[0] ?? 0, top + 0.04, slots[5]?.[1] ?? 0] }),
    );

    return composer.build('GeometryStudies');
  },
});
