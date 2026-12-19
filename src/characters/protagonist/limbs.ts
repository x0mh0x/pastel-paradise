import { CatmullRomCurve3, Group, Mesh, Vector3 } from 'three';
import {
  createMatrix,
  createOrganicBlobGeometry,
  createRoundedFootprintGeometry,
  createRoundedSlabGeometry,
  createSweepGeometry,
} from '../../geometry';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { lerp } from '../../utilities/math';
import { createRadialLoftGeometry, type RadialLoftRing } from '../geometry/radialLoft';
import type { ProtagonistPalette } from './config';
import { getProtagonistMaterial } from './materials';
import { PROTAGONIST_PROPORTIONS } from './proportions';

type Side = -1 | 1;
type RadiusStop = readonly [number, number];

function sampleStops(t: number, stops: readonly RadiusStop[]): number {
  const clamped = Math.min(1, Math.max(0, t));
  for (let index = 0; index < stops.length - 1; index += 1) {
    const a = stops[index];
    const b = stops[index + 1];
    if (!a || !b || clamped > b[0]) continue;
    const span = b[0] - a[0];
    return lerp(a[1], b[1], span > 0 ? (clamped - a[0]) / span : 0);
  }
  return stops[stops.length - 1]?.[1] ?? 0;
}

function sideName(side: Side): 'L' | 'R' {
  return side === 1 ? 'L' : 'R';
}

export function buildArm(context: ProceduralBuildContext, palette: ProtagonistPalette, side: Side): Group {
  const suffix = sideName(side);
  const arm = new Group();
  arm.name = `Arm.${suffix}`;
  arm.position.set(side * PROTAGONIST_PROPORTIONS.shoulderX, PROTAGONIST_PROPORTIONS.shoulderY, 0);
  const wrist = new Vector3(
    side * (PROTAGONIST_PROPORTIONS.wrist.x - PROTAGONIST_PROPORTIONS.shoulderX),
    PROTAGONIST_PROPORTIONS.wrist.y - PROTAGONIST_PROPORTIONS.shoulderY,
    PROTAGONIST_PROPORTIONS.wrist.z,
  );

  const armComposer = new MeshComposer(context.resources);
  const skin = getProtagonistMaterial(context, palette, 'skin');
  const cream = getProtagonistMaterial(context, palette, 'creamFabric');
  const coralLight = getProtagonistMaterial(context, palette, 'coralFabricLight');

  const armCurve = new CatmullRomCurve3(
    [
      new Vector3(side * -0.006, 0.018, -0.006),
      new Vector3(side * 0.03, -0.062, 0.002),
      new Vector3(side * 0.066, -0.215, 0.018),
      new Vector3(side * 0.105, -0.322, 0.055),
      wrist.clone(),
    ],
    false,
    'centripetal',
  );
  const armSkin = createSweepGeometry(armCurve, {
    tubularSegments: 30,
    radialSegments: 12,
    radius: (t) =>
      sampleStops(t, [
        [0, 0.052],
        [0.14, 0.05],
        [0.36, 0.043],
        [0.5, 0.037],
        [0.58, 0.039],
        [0.72, 0.04],
        [0.88, 0.033],
        [1, 0.03],
      ]),
  });
  armComposer.add(armSkin, skin);

  const sleeveCurve = new CatmullRomCurve3(
    [
      new Vector3(side * -0.01, 0.018, -0.004),
      new Vector3(side * 0.008, -0.038, 0.001),
      new Vector3(side * 0.032, -0.1, 0.007),
      new Vector3(side * 0.043, -0.13, 0.01),
    ],
    false,
    'centripetal',
  );
  const shoulderCap = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 20,
    heightSegments: 12,
    lobes: 4,
    lobeAmplitude: 0.045,
    noiseAmplitude: 0.02,
    verticalSquash: 1,
    seed: 52 + (side === 1 ? 1 : 0),
  });
  armComposer.add(
    shoulderCap,
    cream,
    createMatrix({ position: [side * -0.004, -0.002, 0], scale: [0.085, 0.078, 0.09] }),
  );
  const sleeve = createSweepGeometry(sleeveCurve, {
    tubularSegments: 24,
    radialSegments: 22,
    radius: (t, angle) => {
      const base = sampleStops(t, [
        [0, 0.07],
        [0.4, 0.102],
        [0.74, 0.094],
        [1, 0.056],
      ]);
      const gather =
        1 +
        0.03 * Math.sin(4 * angle + side * 0.6) * Math.sin(Math.PI * t) +
        0.017 * Math.sin(7 * angle + 1.1) * Math.sin(Math.PI * t) ** 2;
      return base * gather;
    },
  });
  armComposer.add(sleeve, cream);

  const cuffCurve = new CatmullRomCurve3(
    [0.9, 0.94, 0.975, 1.0].map((t) => sleeveCurve.getPointAt(t)),
    false,
    'centripetal',
  );
  const cuff = createSweepGeometry(cuffCurve, {
    tubularSegments: 8,
    radialSegments: 14,
    radius: (t, angle) => 0.058 + 0.005 * Math.sin(Math.PI * t) + 0.0022 * Math.cos(8 * angle),
  });
  armComposer.add(cuff, coralLight);
  arm.add(armComposer.build(`Arm.${suffix}.SkinAndSleeve`));

  arm.add(buildHand(context, palette, side, wrist));
  return arm;
}

function buildHand(context: ProceduralBuildContext, palette: ProtagonistPalette, side: Side, wristLocal: Vector3): Group {
  const suffix = sideName(side);
  const hand = new Group();
  hand.name = `Hand.${suffix}`;
  hand.position.copy(wristLocal);
  hand.rotation.y = -side * 0.55;
  hand.scale.setScalar(1.05);
  const composer = new MeshComposer(context.resources);
  const skin = getProtagonistMaterial(context, palette, 'skin');

  const palmProfile: readonly RadialLoftRing[] = [
    { y: -0.09, radiusX: 0.014, radiusZ: 0.036, exponent: 2.4 },
    { y: -0.08, radiusX: 0.019, radiusZ: 0.04, exponent: 2.5 },
    { y: -0.058, radiusX: 0.023, radiusZ: 0.041, exponent: 2.4 },
    { y: -0.03, radiusX: 0.026, radiusZ: 0.039, exponent: 2.3 },
    { y: -0.008, radiusX: 0.029, radiusZ: 0.034, exponent: 2.2 },
    { y: 0.01, radiusX: 0.028, radiusZ: 0.029, exponent: 2.2 },
  ];
  composer.add(
    createRadialLoftGeometry({ profile: palmProfile, radialSegments: 28, subdivisions: 1, capTop: true, capBottom: true }),
    skin,
  );

  const fingerSpecs: readonly { z: number; length: number; radius: number; forward: number }[] = [
    { z: 0.026, length: 0.067, radius: 0.0116, forward: 0.006 },
    { z: 0.008, length: 0.075, radius: 0.0122, forward: 0.009 },
    { z: -0.011, length: 0.068, radius: 0.0117, forward: 0.006 },
    { z: -0.029, length: 0.056, radius: 0.0105, forward: 0.003 },
  ];
  for (const [index, finger] of fingerSpecs.entries()) {
    const baseY = -0.075 - (index === 3 ? 0.004 : 0);
    const points = [
      new Vector3(0, baseY, finger.z),
      new Vector3(-side * 0.0055, baseY - finger.length * 0.36, finger.z + finger.forward * 0.4),
      new Vector3(-side * 0.0125, baseY - finger.length * 0.7, finger.z + finger.forward * 0.8),
      new Vector3(-side * 0.018, baseY - finger.length * 0.96, finger.z + finger.forward),
    ];
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    composer.add(
      createSweepGeometry(curve, {
        tubularSegments: 11,
        radialSegments: 7,
        radius: (t) => finger.radius * (1 - 0.74 * t ** 1.15),
      }),
      skin,
    );
  }

  const thumbCurve = new CatmullRomCurve3(
    [
      new Vector3(-side * 0.002, -0.031, 0.031),
      new Vector3(-side * 0.006, -0.047, 0.049),
      new Vector3(-side * 0.011, -0.067, 0.061),
      new Vector3(-side * 0.015, -0.084, 0.063),
    ],
    false,
    'centripetal',
  );
  composer.add(
    createSweepGeometry(thumbCurve, {
      tubularSegments: 11,
      radialSegments: 8,
      radius: (t) => 0.0142 * (1 - 0.6 * t ** 1.15),
    }),
    skin,
  );

  hand.add(composer.build(`Hand.${suffix}.Details`));
  return hand;
}

export function buildLeg(context: ProceduralBuildContext, palette: ProtagonistPalette, side: Side): Group {
  const suffix = sideName(side);
  const leg = new Group();
  leg.name = `Leg.${suffix}`;
  leg.position.set(side * PROTAGONIST_PROPORTIONS.hipX, PROTAGONIST_PROPORTIONS.hipY, 0);
  const composer = new MeshComposer(context.resources);
  const skin = getProtagonistMaterial(context, palette, 'skin');
  const sockMaterial = getProtagonistMaterial(context, palette, 'sock');

  const legCurve = new CatmullRomCurve3(
    [
      new Vector3(side * -0.002, 0.03, 0),
      new Vector3(side * 0.004, -0.12, 0.004),
      new Vector3(side * 0.011, -0.31, 0.011),
      new Vector3(side * 0.014, -0.393, 0.018),
      new Vector3(side * 0.017, -0.515, -0.005),
      new Vector3(side * 0.019, -0.65, -0.002),
      new Vector3(side * 0.02, -0.75, 0),
    ],
    false,
    'centripetal',
  );
  composer.add(
    createSweepGeometry(legCurve, {
      tubularSegments: 34,
      radialSegments: 14,
      radius: (t) =>
        sampleStops(t, [
          [0, 0.097],
          [0.16, 0.092],
          [0.38, 0.077],
          [0.52, 0.074],
          [0.62, 0.072],
          [0.74, 0.061],
          [0.88, 0.05],
          [1, 0.043],
        ]),
    }),
    skin,
  );

  const sockCurve = new CatmullRomCurve3(
    [
      new Vector3(side * 0.0175, -0.486, -0.004),
      new Vector3(side * 0.018, -0.55, -0.006),
      new Vector3(side * 0.019, -0.635, -0.004),
      new Vector3(side * 0.02, -0.745, 0),
    ],
    false,
    'centripetal',
  );
  composer.add(
    createSweepGeometry(sockCurve, {
      tubularSegments: 18,
      radialSegments: 16,
      radius: (t, angle) => {
        const base = sampleStops(t, [
          [0, 0.067],
          [0.25, 0.068],
          [0.45, 0.063],
          [0.62, 0.055],
          [0.82, 0.047],
          [1, 0.042],
        ]);
        return base * (1 + 0.012 * Math.cos(12 * angle + side * 0.3));
      },
    }),
    sockMaterial,
  );
  const sockCuffCurve = new CatmullRomCurve3(
    [
      new Vector3(side * 0.0175, -0.494, -0.004),
      new Vector3(side * 0.0175, -0.482, -0.004),
      new Vector3(side * 0.0175, -0.468, -0.004),
      new Vector3(side * 0.0175, -0.456, -0.004),
    ],
    false,
    'centripetal',
  );
  composer.add(
    createSweepGeometry(sockCuffCurve, {
      tubularSegments: 8,
      radialSegments: 16,
      radius: (t) => 0.068 + 0.006 * Math.sin(Math.PI * t),
    }),
    sockMaterial,
  );
  leg.add(composer.build(`Leg.${suffix}.SkinAndSock`));

  const boot = buildBoot(context, palette, side);
  boot.position.set(side * 0.02, -PROTAGONIST_PROPORTIONS.hipY, 0);
  boot.rotation.y = side * 0.08;
  leg.add(boot);
  return leg;
}

function buildBoot(context: ProceduralBuildContext, palette: ProtagonistPalette, side: Side): Group {
  const suffix = sideName(side);
  const boot = new Group();
  boot.name = `Boot.${suffix}`;
  const composer = new MeshComposer(context.resources);
  const leather = getProtagonistMaterial(context, palette, 'leather');
  const leatherDark = getProtagonistMaterial(context, palette, 'leatherDark');
  const leatherLight = getProtagonistMaterial(context, palette, 'leatherLight');
  const sole = getProtagonistMaterial(context, palette, 'sole');
  const metal = getProtagonistMaterial(context, palette, 'metal');

  composer.add(
    createRoundedFootprintGeometry({
      width: 0.132,
      depth: 0.29,
      height: 0.035,
      exponent: 2.6,
      segments: 36,
      bevel: 0.012,
    }),
    sole,
    createMatrix({ position: [0, 0, 0.07] }),
  );

  const footUpper = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 22,
    heightSegments: 12,
    lobes: 4,
    lobeAmplitude: 0.03,
    noiseAmplitude: 0.02,
    verticalSquash: 1,
    seed: 44,
  });
  composer.add(
    footUpper,
    leather,
    createMatrix({ position: [0, 0.088, 0.064], rotation: [0.02, 0, 0], scale: [0.066, 0.062, 0.145] }),
  );

  const shaftProfile: readonly RadialLoftRing[] = [
    { y: 0.082, radiusX: 0.066, radiusZ: 0.069, centerZ: 0.004, exponent: 2.3 },
    { y: 0.11, radiusX: 0.064, radiusZ: 0.065, centerZ: 0.004, exponent: 2.3 },
    { y: 0.15, radiusX: 0.059, radiusZ: 0.06, centerZ: 0.002, exponent: 2.25 },
    { y: 0.19, radiusX: 0.057, radiusZ: 0.058, centerZ: 0.001, exponent: 2.25 },
    { y: 0.225, radiusX: 0.061, radiusZ: 0.061, centerZ: 0, exponent: 2.25 },
    { y: 0.246, radiusX: 0.064, radiusZ: 0.064, centerZ: 0, exponent: 2.25 },
  ];
  composer.add(
    createRadialLoftGeometry({ profile: shaftProfile, radialSegments: 34, subdivisions: 1, capBottom: true }),
    leather,
  );
  const cuffProfile: readonly RadialLoftRing[] = [
    { y: 0.226, radiusX: 0.065, radiusZ: 0.065, exponent: 2.25 },
    { y: 0.239, radiusX: 0.0685, radiusZ: 0.0685, exponent: 2.25 },
    { y: 0.252, radiusX: 0.065, radiusZ: 0.065, exponent: 2.25 },
    { y: 0.257, radiusX: 0.061, radiusZ: 0.061, exponent: 2.25 },
  ];
  composer.add(createRadialLoftGeometry({ profile: cuffProfile, radialSegments: 34, subdivisions: 1 }), leatherLight);

  const strapProfile: readonly RadialLoftRing[] = [
    { y: 0.165, radiusX: 0.06, radiusZ: 0.061, exponent: 2.25 },
    { y: 0.177, radiusX: 0.064, radiusZ: 0.064, exponent: 2.25 },
    { y: 0.191, radiusX: 0.06, radiusZ: 0.061, exponent: 2.25 },
  ];
  composer.add(createRadialLoftGeometry({ profile: strapProfile, radialSegments: 34, subdivisions: 1 }), leatherDark);

  composer.add(
    createRoundedSlabGeometry({ width: 0.044, height: 0.036, depth: 0.016, exponent: 3, segments: 18, bevel: 0.007 }),
    metal,
    createMatrix({ position: [side * 0.064, 0.179, 0.012], rotation: [0, side * Math.PI * 0.5, 0] }),
  );
  composer.add(
    createRoundedSlabGeometry({ width: 0.023, height: 0.018, depth: 0.014, exponent: 2.8, segments: 14, bevel: 0.005 }),
    leatherDark,
    createMatrix({ position: [side * 0.072, 0.179, 0.012], rotation: [0, side * Math.PI * 0.5, 0] }),
  );

  boot.add(composer.build(`Boot.${suffix}.Details`));
  return boot;
}

/** Root helper used by the protagonist generator for rig-ready joint groups. */
export function buildLimbs(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const limbs = new Group();
  limbs.name = 'Limbs';
  for (const side of [-1, 1] as const) {
    limbs.add(buildArm(context, palette, side));
    limbs.add(buildLeg(context, palette, side));
  }
  return limbs;
}

/** Exposed for hierarchy tests and future rig binding. */
export function findHand(protagonistRoot: Group, side: Side): Group | undefined {
  const suffix = sideName(side);
  const arm = protagonistRoot.getObjectByName(`Arm.${suffix}`);
  const hand = arm?.getObjectByName(`Hand.${suffix}`);
  return hand instanceof Group ? hand : undefined;
}

export function countMeshes(root: Group): number {
  let count = 0;
  root.traverse((object) => {
    if (object instanceof Mesh) count += 1;
  });
  return count;
}
