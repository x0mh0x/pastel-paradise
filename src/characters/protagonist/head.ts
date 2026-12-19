import { CatmullRomCurve3, Color, Group, Mesh, Vector3 } from 'three';
import {
  createOrganicBlobGeometry,
  createSweepGeometry,
  createMatrix,
  multiplyMatrices,
} from '../../geometry';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { smoothstep } from '../../utilities/math';
import { createDomeGeometry } from '../geometry/dome';
import {
  createRadialLoftGeometry,
  radialLoftFrontPoint,
  type RadialLoftRing,
} from '../geometry/radialLoft';
import type { ProtagonistConfig, ProtagonistPalette } from './config';
import { getProtagonistMaterial } from './materials';

export const HEAD_PIVOT_Y = 1.405;
export const HEAD_CENTER_LOCAL_Y = 0.155;
export const HEAD_CENTER_Y = HEAD_PIVOT_Y + HEAD_CENTER_LOCAL_Y;

/** Shaped cranium, cheek, jaw, and chin rings around the head center. */
export const HEAD_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: -0.185, radiusX: 0.018, radiusZ: 0.024, centerZ: 0.018 },
  { y: -0.175, radiusX: 0.058, radiusZ: 0.068, centerZ: 0.02 },
  { y: -0.156, radiusX: 0.104, radiusZ: 0.112, centerZ: 0.02 },
  { y: -0.12, radiusX: 0.144, radiusZ: 0.15, centerZ: 0.016 },
  { y: -0.076, radiusX: 0.172, radiusZ: 0.174, centerZ: 0.013 },
  { y: -0.026, radiusX: 0.188, radiusZ: 0.186, centerZ: 0.012 },
  { y: 0.026, radiusX: 0.195, radiusZ: 0.19, centerZ: 0.01 },
  { y: 0.076, radiusX: 0.188, radiusZ: 0.185, centerZ: 0.006 },
  { y: 0.12, radiusX: 0.165, radiusZ: 0.168, centerZ: 0.0 },
  { y: 0.152, radiusX: 0.12, radiusZ: 0.128, centerZ: -0.004 },
  { y: 0.172, radiusX: 0.06, radiusZ: 0.07, centerZ: -0.006 },
  { y: 0.18, radiusX: 0.012, radiusZ: 0.018, centerZ: -0.006 },
]);

export function buildHead(
  context: ProceduralBuildContext,
  palette: ProtagonistPalette,
  config: ProtagonistConfig,
): Group {
  const pivot = new Group();
  pivot.name = 'Head';
  pivot.position.set(0, HEAD_PIVOT_Y, 0);
  const center = new Group();
  center.name = 'Head.Center';
  center.position.set(0, HEAD_CENTER_LOCAL_Y, 0);
  pivot.add(center);

  const headGeometry = context.resources.track(
    createRadialLoftGeometry({
      profile: HEAD_PROFILE,
      radialSegments: 60,
      subdivisions: 2,
      capTop: true,
      capBottom: true,
      color: createHeadColorFn(palette),
    }),
  );
  const headMesh = new Mesh(headGeometry, getProtagonistMaterial(context, palette, 'skinVertex'));
  headMesh.name = 'Head.Skin';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  center.add(headMesh);

  center.add(buildEarsAndNose(context, palette));
  center.add(buildEyes(context, palette));
  center.add(buildBrows(context, palette));
  center.add(buildMouth(context, palette));
  if (config.freckles) center.add(buildFreckles(context, palette));
  return pivot;
}

function createHeadColorFn(palette: ProtagonistPalette) {
  const skin = new Color(palette.skin);
  const light = new Color(palette.skinLight);
  const blush = new Color(palette.blush);
  const shadow = new Color(palette.skinShadow);
  return (target: Color, point: Vector3, _theta: number, y: number): void => {
    target.copy(skin);
    target.lerp(light, smoothstep(-0.025, 0.145, y) * 0.22);
    if (point.z > 0.04) {
      const left = Math.hypot(point.x + 0.11, point.y + 0.05);
      const right = Math.hypot(point.x - 0.11, point.y + 0.05);
      const weight = Math.max(Math.exp(-(left * left) / (2 * 0.052 * 0.052)), Math.exp(-(right * right) / (2 * 0.052 * 0.052)));
      target.lerp(blush, Math.min(0.36, weight * 0.36));
    }
    target.lerp(shadow, smoothstep(-0.09, -0.18, y) * 0.11);
  };
}

function buildEarsAndNose(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const composer = new MeshComposer(context.resources);
  const skin = getProtagonistMaterial(context, palette, 'skin');
  const warm = getProtagonistMaterial(context, palette, 'skinWarm');
  const ear = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 18,
    heightSegments: 11,
    lobes: 4,
    lobeAmplitude: 0.055,
    noiseAmplitude: 0.018,
    verticalSquash: 1,
    seed: 8,
  });
  const nose = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 18,
    heightSegments: 11,
    lobes: 3,
    lobeAmplitude: 0.025,
    noiseAmplitude: 0.008,
    verticalSquash: 1,
    seed: 4,
  });
  for (const side of [-1, 1] as const) {
    composer.add(
      ear,
      skin,
      createMatrix({
        position: [side * 0.193, -0.004, 0.002],
        rotation: [0.05, side * 0.1, side * -0.08],
        scale: [0.036, 0.066, 0.031],
      }),
    );
    composer.add(
      ear,
      warm,
      createMatrix({
        position: [side * 0.209, -0.005, 0.018],
        rotation: [0.04, side * 0.12, side * -0.06],
        scale: [0.017, 0.039, 0.017],
      }),
    );
  }
  composer.add(
    nose,
    skin,
    createMatrix({ position: [0, -0.039, 0.194], rotation: [0.02, 0, 0], scale: [0.02, 0.018, 0.024] }),
  );
  const group = composer.build('Head.SkinDetails');
  return group;
}

function buildEyes(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const composer = new MeshComposer(context.resources);
  const whiteMaterial = getProtagonistMaterial(context, palette, 'eyeWhite');
  const irisMaterial = getProtagonistMaterial(context, palette, 'iris');
  const pupilMaterial = getProtagonistMaterial(context, palette, 'pupil');
  const lightMaterial = getProtagonistMaterial(context, palette, 'catchlight');
  const lashMaterial = getProtagonistMaterial(context, palette, 'lash');

  const white = createDomeGeometry({ radiusX: 0.053, radiusY: 0.0645, depth: 0.014, segments: 32, rings: 9 });
  const iris = createDomeGeometry({
    radiusX: 0.041,
    radiusY: 0.048,
    depth: 0.0085,
    segments: 28,
    rings: 8,
    colors: {
      center: palette.irisCenter,
      mid: palette.irisMid,
      edge: palette.irisEdge,
      midOffset: 0.42,
    },
  });
  const pupil = createDomeGeometry({ radiusX: 0.019, radiusY: 0.0262, depth: 0.0052, segments: 22, rings: 6 });
  const highlight = createDomeGeometry({ radiusX: 0.0092, radiusY: 0.0108, depth: 0.0028, segments: 18, rings: 5 });
  const sparkle = createDomeGeometry({ radiusX: 0.0042, radiusY: 0.0049, depth: 0.002, segments: 14, rings: 4 });

  for (const side of [-1, 1] as const) {
    const eyeX = side * 0.076;
    const eyeY = 0.009;
    const surface = radialLoftFrontPoint(HEAD_PROFILE, eyeY, eyeX);
    const eyeZ = (surface?.z ?? 0.185) - 0.006;
    const eyeMatrix = createMatrix({ position: [eyeX, eyeY, eyeZ], rotation: [0, side * 0.1, 0] });

    composer.add(white, whiteMaterial, eyeMatrix);
    composer.add(iris, irisMaterial, multiplyMatrices(eyeMatrix, { position: [0, 0.001, 0.0088] }));
    composer.add(pupil, pupilMaterial, multiplyMatrices(eyeMatrix, { position: [0, 0.001, 0.0163] }));
    composer.add(highlight, lightMaterial, multiplyMatrices(eyeMatrix, { position: [-0.0115, 0.012, 0.0207] }));
    composer.add(sparkle, lightMaterial, multiplyMatrices(eyeMatrix, { position: [0.0105, -0.0095, 0.0201] }));

    const lashPoints: Vector3[] = [];
    for (let index = 0; index <= 7; index += 1) {
      const t = index / 7;
      const angle = Math.PI * (0.985 - t * 0.93);
      const x = side * 0.048 * Math.cos(angle);
      const y = 0.058 * Math.sin(angle) + 0.0024;
      const z = 0.0036 + 0.0052 * Math.sin(angle);
      lashPoints.push(new Vector3(x, y, z));
    }
    lashPoints.push(new Vector3(side * 0.0585, 0.0085, 0.0022));
    const lashCurve = new CatmullRomCurve3(lashPoints, false, 'centripetal');
    const lash = createSweepGeometry(lashCurve, {
      tubularSegments: 18,
      radialSegments: 6,
      radius: (t) => {
        const body = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.66;
        const wing = smoothstep(0.82, 1, t);
        return 0.0017 + 0.0031 * body - wing * 0.0013;
      },
    });
    composer.add(lash, lashMaterial, eyeMatrix);
  }
  return composer.build('Head.Eyes');
}

function buildBrows(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const composer = new MeshComposer(context.resources);
  const material = getProtagonistMaterial(context, palette, 'brow');
  for (const side of [-1, 1] as const) {
    const specs: readonly [number, number][] = [
      [0.031, 0.108],
      [0.055, 0.117],
      [0.083, 0.121],
      [0.111, 0.117],
      [0.134, 0.109],
    ];
    const points = specs.map(([x, y]) => {
      const front = radialLoftFrontPoint(HEAD_PROFILE, y, side * x);
      return new Vector3(side * x, y, (front?.z ?? 0.15) + 0.006);
    });
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    const brow = createSweepGeometry(curve, {
      tubularSegments: 16,
      radialSegments: 6,
      radius: (t) => 0.0027 + 0.0033 * Math.sin(Math.PI * t) ** 0.72,
    });
    composer.add(brow, material);
  }
  return composer.build('Head.Brows');
}

function buildMouth(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const composer = new MeshComposer(context.resources);
  const lip = getProtagonistMaterial(context, palette, 'lip');
  const lipLight = getProtagonistMaterial(context, palette, 'lipLight');
  const specs: readonly [number, number][] = [
    [-0.04, -0.096],
    [-0.022, -0.102],
    [0, -0.1045],
    [0.022, -0.102],
    [0.04, -0.096],
  ];
  const points = specs.map(([x, y]) => {
    const front = radialLoftFrontPoint(HEAD_PROFILE, y, x);
    return new Vector3(x, y, (front?.z ?? 0.17) + 0.005);
  });
  const smile = createSweepGeometry(new CatmullRomCurve3(points, false, 'centripetal'), {
    tubularSegments: 20,
    radialSegments: 6,
    radius: (t) => 0.0017 + 0.0019 * Math.sin(Math.PI * t) ** 0.8,
  });
  composer.add(smile, lip);

  const soft = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 14,
    heightSegments: 8,
    lobes: 3,
    lobeAmplitude: 0.04,
    noiseAmplitude: 0.012,
    verticalSquash: 1,
    seed: 5,
  });
  const lowerFront = radialLoftFrontPoint(HEAD_PROFILE, -0.111, 0);
  composer.add(
    soft,
    lipLight,
    createMatrix({ position: [0, -0.111, (lowerFront?.z ?? 0.17) + 0.005], scale: [0.0185, 0.0062, 0.0082] }),
  );
  return composer.build('Head.Mouth');
}

function buildFreckles(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const composer = new MeshComposer(context.resources);
  const material = getProtagonistMaterial(context, palette, 'freckle');
  const freckle = createDomeGeometry({ radiusX: 0.0034, radiusY: 0.0028, depth: 0.0012, segments: 10, rings: 3 });
  const positions: readonly [number, number, number][] = [
    [-0.012, -0.012, 0.86],
    [0.011, -0.013, 0.92],
    [-0.092, -0.025, 0.92],
    [-0.11, -0.019, 0.8],
    [-0.078, -0.016, 0.82],
    [0.092, -0.025, 0.92],
    [0.11, -0.019, 0.8],
    [0.078, -0.016, 0.82],
  ];
  for (const [x, y, scale] of positions) {
    const front = radialLoftFrontPoint(HEAD_PROFILE, y, x);
    if (!front) continue;
    composer.add(
      freckle,
      material,
      createMatrix({
        position: [x, y, front.z + 0.0016],
        rotation: [0, x * 1.2, 0],
        scale: [scale, scale, scale],
      }),
    );
  }
  return composer.build('Head.Freckles');
}
