import { CatmullRomCurve3, Group, Vector3 } from 'three';
import {
  applyVerticalGradient,
  createBotanicalSurfaceGeometry,
  createMatrix,
  createOrganicBlobGeometry,
  createSweepGeometry,
  multiplyMatrices,
} from '../../geometry';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import type { ProtagonistPalette } from './config';
import { getProtagonistMaterial } from './materials';

type PointTuple = readonly [number, number, number];

/** Builds Mira's berry-rose hair in Head.Center local coordinates. */
export function buildHair(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const hairGroup = new Group();
  hairGroup.name = 'Hair';

  const hairVertex = getProtagonistMaterial(context, palette, 'hairVertex');
  const hair = getProtagonistMaterial(context, palette, 'hair');
  const ribbon = getProtagonistMaterial(context, palette, 'ribbon');
  const ribbonLight = getProtagonistMaterial(context, palette, 'ribbonLight');
  const metal = getProtagonistMaterial(context, palette, 'metal');

  // ---- Sculpted crown and back mass -------------------------------------
  const capComposer = new MeshComposer(context.resources);
  const mass = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 28,
    heightSegments: 18,
    lobes: 6,
    lobeAmplitude: 0.055,
    noiseAmplitude: 0.035,
    verticalSquash: 1,
    seed: 21,
  });
  applyVerticalGradient(mass, [
    { offset: 0, color: palette.hairDeep },
    { offset: 0.52, color: palette.hair },
    { offset: 0.965, color: palette.hairMid },
    { offset: 1, color: palette.hairLight },
  ]);
  const crown = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 24,
    heightSegments: 16,
    lobes: 5,
    lobeAmplitude: 0.06,
    noiseAmplitude: 0.03,
    verticalSquash: 1,
    seed: 27,
  });
  applyVerticalGradient(crown, [
    { offset: 0, color: palette.hairDeep },
    { offset: 0.55, color: palette.hair },
    { offset: 1, color: palette.hairMid },
  ]);
  capComposer.add(mass, hairVertex, createMatrix({ position: [0, 0.03, -0.048], scale: [0.229, 0.225, 0.215] }));
  capComposer.add(
    crown,
    hairVertex,
    createMatrix({ position: [-0.012, 0.094, -0.075], rotation: [0.08, 0.1, -0.06], scale: [0.207, 0.155, 0.17] }),
  );
  hairGroup.add(capComposer.build('Hair.Cap'));

  // ---- Swept bangs and face-framing locks --------------------------------
  const bangsComposer = new MeshComposer(context.resources);
  const addLock = (
    composer: MeshComposer,
    material: ReturnType<typeof getProtagonistMaterial>,
    points: readonly PointTuple[],
    radius: (t: number) => number,
    tubularSegments = 18,
    radialSegments = 7,
  ): void => {
    const curve = new CatmullRomCurve3(
      points.map(([x, y, z]) => new Vector3(x, y, z)),
      false,
      'centripetal',
    );
    composer.add(
      createSweepGeometry(curve, {
        tubularSegments,
        radialSegments,
        radius,
      }),
      material,
    );
  };
  const bangProfile = (root: number, belly: number, tip: number) => (t: number): number => {
    if (t < 0.48) return root + (belly - root) * Math.sin((t / 0.48) * Math.PI * 0.5);
    return belly + (tip - belly) * ((t - 0.48) / 0.52) ** 1.25;
  };

  addLock(
    bangsComposer,
    hair,
    [
      [-0.072, 0.168, 0.09],
      [-0.026, 0.166, 0.141],
      [0.034, 0.156, 0.161],
      [0.094, 0.142, 0.151],
      [0.142, 0.124, 0.121],
    ],
    bangProfile(0.021, 0.031, 0.0045),
    20,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [-0.05, 0.164, 0.102],
      [-0.006, 0.158, 0.151],
      [0.04, 0.147, 0.161],
      [0.078, 0.134, 0.148],
    ],
    bangProfile(0.017, 0.025, 0.0035),
    18,
    7,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [-0.082, 0.162, 0.087],
      [-0.12, 0.148, 0.119],
      [-0.15, 0.125, 0.113],
      [-0.169, 0.097, 0.086],
    ],
    bangProfile(0.02, 0.029, 0.0045),
    18,
    7,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [-0.026, 0.165, 0.108],
      [-0.002, 0.156, 0.158],
      [0.012, 0.141, 0.168],
    ],
    bangProfile(0.013, 0.018, 0.003),
    14,
    6,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [0.06, 0.162, 0.086],
      [0.119, 0.147, 0.122],
      [0.161, 0.124, 0.114],
      [0.184, 0.092, 0.081],
    ],
    bangProfile(0.02, 0.028, 0.0045),
    18,
    7,
  );

  // Long locks framing the face, kept in front of the ears.
  addLock(
    bangsComposer,
    hair,
    [
      [-0.139, 0.122, 0.062],
      [-0.188, 0.056, 0.092],
      [-0.205, -0.024, 0.098],
      [-0.192, -0.102, 0.079],
      [-0.164, -0.148, 0.058],
    ],
    bangProfile(0.026, 0.034, 0.0045),
    22,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [0.137, 0.12, 0.06],
      [0.192, 0.058, 0.084],
      [0.212, -0.024, 0.085],
      [0.2, -0.105, 0.07],
      [0.174, -0.153, 0.05],
    ],
    bangProfile(0.025, 0.032, 0.0045),
    22,
    8,
  );
  // Layered back locks break up the silhouette in rear inspection views.
  const backLockProfile = bangProfile(0.022, 0.038, 0.007);
  addLock(
    bangsComposer,
    hair,
    [
      [-0.035, 0.17, -0.058],
      [-0.07, 0.105, -0.18],
      [-0.075, 0.015, -0.245],
      [-0.06, -0.085, -0.235],
      [-0.035, -0.17, -0.168],
    ],
    backLockProfile,
    24,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [0.035, 0.17, -0.058],
      [0.06, 0.105, -0.185],
      [0.065, 0.012, -0.25],
      [0.05, -0.09, -0.238],
      [0.025, -0.175, -0.17],
    ],
    backLockProfile,
    24,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [0, 0.172, -0.05],
      [0.005, 0.095, -0.195],
      [0.01, 0, -0.258],
      [0.005, -0.1, -0.242],
      [-0.005, -0.18, -0.16],
    ],
    bangProfile(0.02, 0.034, 0.006),
    24,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [-0.085, 0.15, -0.04],
      [-0.13, 0.08, -0.15],
      [-0.14, -0.005, -0.205],
      [-0.125, -0.095, -0.2],
      [-0.1, -0.165, -0.145],
    ],
    bangProfile(0.02, 0.033, 0.006),
    22,
    8,
  );
  addLock(
    bangsComposer,
    hair,
    [
      [0.085, 0.15, -0.04],
      [0.13, 0.08, -0.15],
      [0.14, -0.005, -0.205],
      [0.125, -0.095, -0.2],
      [0.1, -0.165, -0.145],
    ],
    bangProfile(0.02, 0.033, 0.006),
    22,
    8,
  );
  hairGroup.add(bangsComposer.build('Hair.Bangs'));

  // ---- Swept crown strands gathering into the ponytail -------------------
  const crownComposer = new MeshComposer(context.resources);
  addLock(
    crownComposer,
    hair,
    [
      [-0.04, 0.214, 0.022],
      [0.03, 0.235, -0.014],
      [0.1, 0.221, -0.036],
      [0.158, 0.17, -0.038],
    ],
    bangProfile(0.016, 0.025, 0.009),
    20,
    7,
  );
  addLock(
    crownComposer,
    hair,
    [
      [-0.082, 0.194, 0.0],
      [-0.012, 0.228, -0.034],
      [0.07, 0.228, -0.06],
      [0.14, 0.185, -0.05],
      [0.168, 0.154, -0.036],
    ],
    bangProfile(0.016, 0.026, 0.008),
    22,
    7,
  );
  addLock(
    crownComposer,
    hair,
    [
      [0.028, 0.192, 0.078],
      [0.09, 0.215, 0.04],
      [0.14, 0.19, -0.01],
      [0.168, 0.155, -0.034],
    ],
    bangProfile(0.015, 0.024, 0.008),
    20,
    7,
  );
  hairGroup.add(crownComposer.build('Hair.CrownLocks'));

  // ---- High side ponytail -------------------------------------------------
  const ponytailComposer = new MeshComposer(context.resources);
  const tie: PointTuple = [0.172, 0.145, -0.032];
  const tailProfile = (root: number, belly: number, tip: number) => (t: number): number => {
    if (t < 0.38) return root + (belly - root) * Math.sin((t / 0.38) * Math.PI * 0.5);
    return belly + (tip - belly) * ((t - 0.38) / 0.62) ** 1.15;
  };
  addLock(
    ponytailComposer,
    hair,
    [
      tie,
      [0.228, 0.205, -0.048],
      [0.288, 0.192, -0.068],
      [0.321, 0.118, -0.078],
      [0.313, 0.024, -0.068],
      [0.276, -0.05, -0.052],
    ],
    tailProfile(0.042, 0.056, 0.006),
    26,
    9,
  );
  addLock(
    ponytailComposer,
    hair,
    [
      [tie[0] + 0.008, tie[1] - 0.004, tie[2] - 0.012],
      [0.228, 0.183, -0.086],
      [0.284, 0.153, -0.118],
      [0.309, 0.075, -0.129],
      [0.29, 0.002, -0.116],
      [0.254, -0.057, -0.097],
    ],
    tailProfile(0.035, 0.047, 0.005),
    24,
    8,
  );
  addLock(
    ponytailComposer,
    hair,
    [
      [tie[0] + 0.004, tie[1] + 0.006, tie[2] + 0.004],
      [0.202, 0.194, -0.016],
      [0.259, 0.183, -0.012],
      [0.297, 0.125, -0.021],
      [0.304, 0.045, -0.035],
      [0.278, -0.02, -0.042],
    ],
    tailProfile(0.03, 0.043, 0.005),
    24,
    8,
  );
  addLock(
    ponytailComposer,
    hair,
    [
      [tie[0] + 0.015, tie[1] + 0.02, tie[2] - 0.02],
      [0.212, 0.222, -0.042],
      [0.261, 0.237, -0.052],
      [0.294, 0.2, -0.062],
      [0.303, 0.157, -0.06],
    ],
    tailProfile(0.027, 0.034, 0.004),
    20,
    7,
  );
  const ponytailBase = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 18,
    heightSegments: 12,
    lobes: 5,
    lobeAmplitude: 0.07,
    noiseAmplitude: 0.025,
    verticalSquash: 1,
    seed: 33,
  });
  ponytailComposer.add(
    ponytailBase,
    hair,
    createMatrix({ position: [tie[0] + 0.018, tie[1] + 0.012, tie[2] - 0.005], rotation: [0.2, 0.2, -0.35], scale: [0.061, 0.056, 0.058] }),
  );
  hairGroup.add(ponytailComposer.build('Hair.Ponytail'));

  // ---- Ribbon bow, streamers, and gold leaf hairpins ---------------------
  const ribbonComposer = new MeshComposer(context.resources);
  const bandPoints: Vector3[] = [];
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2;
    bandPoints.push(new Vector3(Math.cos(angle) * 0.058, Math.sin(angle) * 0.052, 0));
  }
  const band = createSweepGeometry(new CatmullRomCurve3(bandPoints, true, 'centripetal'), {
    tubularSegments: 28,
    radialSegments: 8,
    radius: 0.013,
    closed: true,
  });
  ribbonComposer.add(
    band,
    ribbon,
    createMatrix({ position: [tie[0] + 0.005, tie[1] + 0.002, tie[2] + 0.006], rotation: [0.18, 0.58, -0.35] }),
  );

  const bowLoop = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 18,
    heightSegments: 10,
    lobes: 3,
    lobeAmplitude: 0.12,
    noiseAmplitude: 0.025,
    verticalSquash: 1,
    seed: 35,
  });
  const bowCenter: PointTuple = [0.204, 0.165, -0.004];
  ribbonComposer.add(
    bowLoop,
    ribbon,
    createMatrix({
      position: [bowCenter[0] + 0.032, bowCenter[1] + 0.035, bowCenter[2]],
      rotation: [0.12, 0.18, 0.58],
      scale: [0.068, 0.037, 0.021],
    }),
  );
  ribbonComposer.add(
    bowLoop,
    ribbonLight,
    createMatrix({
      position: [bowCenter[0] + 0.031, bowCenter[1] - 0.028, bowCenter[2] + 0.002],
      rotation: [-0.08, 0.18, -0.58],
      scale: [0.064, 0.035, 0.02],
    }),
  );
  const knot = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 14,
    heightSegments: 9,
    lobes: 4,
    lobeAmplitude: 0.06,
    noiseAmplitude: 0.015,
    verticalSquash: 1,
    seed: 37,
  });
  ribbonComposer.add(
    knot,
    ribbon,
    createMatrix({ position: [bowCenter[0] + 0.004, bowCenter[1] + 0.004, bowCenter[2] + 0.017], scale: [0.027, 0.026, 0.023] }),
  );
  addLock(
    ribbonComposer,
    ribbonLight,
    [
      [bowCenter[0] - 0.004, bowCenter[1] - 0.012, bowCenter[2] + 0.018],
      [0.214, 0.086, 0.025],
      [0.231, 0.008, 0.038],
      [0.221, -0.07, 0.032],
    ],
    (t) => 0.011 + 0.009 * Math.sin(Math.PI * t) ** 0.6 - 0.006 * t,
    18,
    6,
  );
  addLock(
    ribbonComposer,
    ribbon,
    [
      [bowCenter[0] - 0.004, bowCenter[1] - 0.016, bowCenter[2] + 0.012],
      [0.19, 0.075, 0.031],
      [0.201, -0.007, 0.046],
      [0.186, -0.087, 0.04],
    ],
    (t) => 0.01 + 0.008 * Math.sin(Math.PI * t) ** 0.6 - 0.0055 * t,
    18,
    6,
  );

  // Two small golden leaf hairpins tucked into the left temple.
  const leaf = createBotanicalSurfaceGeometry({
    length: 0.062,
    halfWidth: 0.022,
    arch: 0.012,
    tipLift: 0.004,
    cup: 0.3,
    baseWidth: 0.08,
    uSegments: 10,
    vSegments: 5,
  });
  ribbonComposer.add(
    leaf,
    metal,
    multiplyMatrices(
      createMatrix({ position: [-0.143, 0.131, 0.111] }),
      { rotation: [0.15, 2.45, -0.95] },
    ),
  );
  ribbonComposer.add(
    leaf,
    metal,
    multiplyMatrices(
      createMatrix({ position: [-0.152, 0.111, 0.108] }),
      { rotation: [0.12, 2.58, -1.35] },
    ),
  );
  hairGroup.add(ribbonComposer.build('Hair.Ribbon'));

  return hairGroup;
}
