import { CatmullRomCurve3, Group, Vector3 } from 'three';
import {
  createArchedSlabGeometry,
  createBotanicalSurfaceGeometry,
  createLatheGeometry,
  createMatrix,
  createOrganicBlobGeometry,
  createRoundedFootprintGeometry,
  createRoundedSlabGeometry,
  createSweepGeometry,
  multiplyMatrices,
} from '../../geometry';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import {
  createGarmentShellGeometry,
  createRadialLoftGeometry,
  radialLoftFrontPoint,
  radialLoftSurfacePoint,
  radialRingBackPoint,
  sampleRadialRing,
  type RadialLoftRing,
} from '../geometry/radialLoft';
import type { ProtagonistPalette } from './config';
import { getProtagonistMaterial } from './materials';

export const BODY_CORE_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: 0.835, radiusX: 0.145, radiusZ: 0.108, centerZ: 0.002, exponent: 2.25 },
  { y: 0.875, radiusX: 0.152, radiusZ: 0.114, centerZ: 0.004, exponent: 2.25 },
  { y: 0.93, radiusX: 0.139, radiusZ: 0.103, centerZ: 0.004, exponent: 2.22 },
  { y: 1.0, radiusX: 0.123, radiusZ: 0.092, centerZ: 0.004, exponent: 2.2 },
  { y: 1.06, radiusX: 0.135, radiusZ: 0.101, centerZ: 0.006, exponent: 2.2 },
  { y: 1.12, radiusX: 0.155, radiusZ: 0.114, centerZ: 0.008, exponent: 2.2 },
  { y: 1.18, radiusX: 0.164, radiusZ: 0.12, centerZ: 0.008, exponent: 2.22 },
  { y: 1.24, radiusX: 0.166, radiusZ: 0.114, centerZ: 0.004, exponent: 2.25 },
  { y: 1.285, radiusX: 0.16, radiusZ: 0.101, centerZ: 0, exponent: 2.25 },
  { y: 1.305, radiusX: 0.11, radiusZ: 0.076, centerZ: 0, exponent: 2.1 },
]);

export const BLOUSE_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: 0.86, radiusX: 0.156, radiusZ: 0.118, centerZ: 0.002, exponent: 2.3 },
  { y: 0.9, radiusX: 0.157, radiusZ: 0.12, centerZ: 0.004, exponent: 2.28 },
  { y: 0.95, radiusX: 0.142, radiusZ: 0.106, centerZ: 0.004, exponent: 2.25 },
  { y: 1.0, radiusX: 0.132, radiusZ: 0.1, centerZ: 0.004, exponent: 2.2 },
  { y: 1.06, radiusX: 0.145, radiusZ: 0.11, centerZ: 0.006, exponent: 2.2 },
  { y: 1.12, radiusX: 0.166, radiusZ: 0.125, centerZ: 0.008, exponent: 2.2 },
  { y: 1.18, radiusX: 0.176, radiusZ: 0.132, centerZ: 0.008, exponent: 2.22 },
  { y: 1.24, radiusX: 0.177, radiusZ: 0.125, centerZ: 0.004, exponent: 2.24 },
  { y: 1.285, radiusX: 0.169, radiusZ: 0.109, centerZ: 0, exponent: 2.25 },
  { y: 1.31, radiusX: 0.116, radiusZ: 0.083, centerZ: 0, exponent: 2.12 },
]);

export const VEST_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: 0.992, radiusX: 0.149, radiusZ: 0.114, centerZ: 0.004, exponent: 2.25 },
  { y: 1.045, radiusX: 0.158, radiusZ: 0.12, centerZ: 0.005, exponent: 2.23 },
  { y: 1.105, radiusX: 0.178, radiusZ: 0.135, centerZ: 0.008, exponent: 2.22 },
  { y: 1.165, radiusX: 0.188, radiusZ: 0.143, centerZ: 0.008, exponent: 2.22 },
  { y: 1.225, radiusX: 0.19, radiusZ: 0.137, centerZ: 0.005, exponent: 2.24 },
  { y: 1.27, radiusX: 0.184, radiusZ: 0.124, centerZ: 0.002, exponent: 2.26 },
  { y: 1.296, radiusX: 0.176, radiusZ: 0.115, centerZ: 0, exponent: 2.24 },
]);

export const BELT_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: 0.976, radiusX: 0.153, radiusZ: 0.117, centerZ: 0.004, exponent: 2.25 },
  { y: 0.992, radiusX: 0.159, radiusZ: 0.122, centerZ: 0.004, exponent: 2.25 },
  { y: 1.016, radiusX: 0.157, radiusZ: 0.12, centerZ: 0.004, exponent: 2.25 },
  { y: 1.032, radiusX: 0.15, radiusZ: 0.114, centerZ: 0.004, exponent: 2.25 },
]);

export const SKIRT_PROFILE: readonly RadialLoftRing[] = Object.freeze([
  { y: 0.665, radiusX: 0.27, radiusZ: 0.218, centerZ: 0.008, exponent: 2.1 },
  { y: 0.7, radiusX: 0.266, radiusZ: 0.214, centerZ: 0.008, exponent: 2.1 },
  { y: 0.75, radiusX: 0.252, radiusZ: 0.202, centerZ: 0.008, exponent: 2.12 },
  { y: 0.81, radiusX: 0.23, radiusZ: 0.184, centerZ: 0.007, exponent: 2.15 },
  { y: 0.87, radiusX: 0.203, radiusZ: 0.162, centerZ: 0.006, exponent: 2.18 },
  { y: 0.93, radiusX: 0.177, radiusZ: 0.14, centerZ: 0.005, exponent: 2.2 },
  { y: 0.98, radiusX: 0.158, radiusZ: 0.122, centerZ: 0.004, exponent: 2.22 },
  { y: 1.005, radiusX: 0.149, radiusZ: 0.115, centerZ: 0.004, exponent: 2.24 },
]);

export function buildOutfit(context: ProceduralBuildContext, palette: ProtagonistPalette): Group {
  const outfit = new Group();
  outfit.name = 'Outfit';

  // ---- Base body core and cream blouse ----------------------------------
  const baseComposer = new MeshComposer(context.resources);
  const core = createRadialLoftGeometry({
    profile: BODY_CORE_PROFILE,
    radialSegments: 44,
    subdivisions: 1,
    capTop: true,
    capBottom: true,
  });
  baseComposer.add(core, getProtagonistMaterial(context, palette, 'skin'));
  const blouse = createRadialLoftGeometry({
    profile: BLOUSE_PROFILE,
    radialSegments: 48,
    subdivisions: 1,
    capTop: true,
    capBottom: true,
  });
  baseComposer.add(blouse, getProtagonistMaterial(context, palette, 'creamFabric'));
  const baseGroup = baseComposer.build('Outfit.BaseLayers');
  const coreMesh = baseGroup.children.find((child) => child.name.includes('skin'));
  if (coreMesh) coreMesh.name = 'Body.Core';
  outfit.add(baseGroup);

  // ---- Coral petal vest --------------------------------------------------
  const vestComposer = new MeshComposer(context.resources);
  const coral = getProtagonistMaterial(context, palette, 'coralFabric');
  const coralLight = getProtagonistMaterial(context, palette, 'coralFabricLight');
  const metal = getProtagonistMaterial(context, palette, 'metal');
  const vestTop = (theta: number): number => {
    const front = Math.max(0, Math.sin(theta));
    const side = Math.abs(Math.cos(theta));
    return 1.294 - 0.075 * front ** 2.15 - 0.028 * side ** 3;
  };
  const vest = createGarmentShellGeometry({
    profile: VEST_PROFILE,
    bottomY: 0.992,
    topY: vestTop,
    radialSegments: 58,
    rows: 18,
  });
  vestComposer.add(vest, coral);

  const necklinePoints: Vector3[] = [];
  for (let index = 0; index < 58; index += 1) {
    const theta = (index / 58) * Math.PI * 2;
    const y = vestTop(theta) + 0.003;
    const ring = sampleRadialRing(VEST_PROFILE, Math.min(1.294, y));
    necklinePoints.push(
      radialLoftSurfacePoint({ ...ring, rx: ring.rx + 0.006, rz: ring.rz + 0.006 }, theta),
    );
  }
  vestComposer.add(
    createSweepGeometry(new CatmullRomCurve3(necklinePoints, true, 'centripetal'), {
      tubularSegments: 90,
      radialSegments: 7,
      radius: 0.008,
      closed: true,
    }),
    coralLight,
  );

  const frontTop = vestTop(Math.PI / 2);
  const seamPoints: Vector3[] = [];
  for (let index = 0; index <= 7; index += 1) {
    const y = frontTop - 0.008 - (index / 7) * (frontTop - 1.012);
    const front = radialLoftFrontPoint(VEST_PROFILE, y, 0);
    if (front) seamPoints.push(new Vector3(0, y, front.z + 0.004));
  }
  vestComposer.add(
    createSweepGeometry(new CatmullRomCurve3(seamPoints, false, 'centripetal'), {
      tubularSegments: 20,
      radialSegments: 6,
      radius: 0.0052,
    }),
    coralLight,
  );
  const backSeamPoints: Vector3[] = [];
  const backTop = vestTop((Math.PI * 3) / 2);
  for (let index = 0; index <= 7; index += 1) {
    const y = backTop - 0.008 - (index / 7) * (backTop - 1.012);
    const ring = sampleRadialRing(VEST_PROFILE, y);
    const back = radialRingBackPoint(ring, 0);
    if (back) backSeamPoints.push(new Vector3(0, y, back.z - 0.004));
  }
  vestComposer.add(
    createSweepGeometry(new CatmullRomCurve3(backSeamPoints, false, 'centripetal'), {
      tubularSegments: 20,
      radialSegments: 6,
      radius: 0.0052,
    }),
    coralLight,
  );

  const button = createLatheGeometry(
    [
      [0, 0],
      [0.018, 0],
      [0.0205, 0.006],
      [0.0175, 0.013],
      [0.009, 0.0185],
      [0, 0.02],
    ],
    { segments: 16 },
  );
  for (const y of [1.19, 1.146, 1.102, 1.058]) {
    const front = radialLoftFrontPoint(VEST_PROFILE, y, 0);
    if (!front) continue;
    vestComposer.add(
      button,
      metal,
      createMatrix({ position: [0, y, front.z + 0.012], rotation: [Math.PI / 2, 0, 0] }),
    );
  }
  outfit.add(vestComposer.build('Outfit.Vest'));

  // ---- Teal neckerchief --------------------------------------------------
  const scarfComposer = new MeshComposer(context.resources);
  const ribbon = getProtagonistMaterial(context, palette, 'ribbon');
  const ribbonLight = getProtagonistMaterial(context, palette, 'ribbonLight');
  const scarfLoop: Vector3[] = [];
  for (let index = 0; index < 18; index += 1) {
    const theta = (index / 18) * Math.PI * 2;
    scarfLoop.push(
      new Vector3(Math.cos(theta) * 0.077, 1.322 - Math.sin(theta) * 0.006, Math.sin(theta) * 0.073),
    );
  }
  scarfComposer.add(
    createSweepGeometry(new CatmullRomCurve3(scarfLoop, true, 'centripetal'), {
      tubularSegments: 42,
      radialSegments: 8,
      radius: 0.0165,
      closed: true,
    }),
    ribbon,
  );
  const knotGeometry = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 16,
    heightSegments: 10,
    lobes: 4,
    lobeAmplitude: 0.08,
    noiseAmplitude: 0.02,
    verticalSquash: 1,
    seed: 41,
  });
  const knotPosition: [number, number, number] = [-0.022, 1.305, 0.094];
  scarfComposer.add(knotGeometry, ribbon, createMatrix({ position: knotPosition, scale: [0.027, 0.025, 0.024] }));
  const tail = createBotanicalSurfaceGeometry({
    length: 0.138,
    halfWidth: 0.03,
    arch: 0.012,
    tipLift: 0.004,
    cup: 0.24,
    baseWidth: 0.22,
    profilePower: 0.8,
    uSegments: 14,
    vSegments: 7,
  });
  const tailRoot = createMatrix({ position: knotPosition });
  scarfComposer.add(
    tail,
    ribbonLight,
    multiplyMatrices(tailRoot, { rotation: [0, 0, 0.24] }, { rotation: [0.88, 0, 0] }),
  );
  scarfComposer.add(
    tail,
    ribbon,
    multiplyMatrices(tailRoot, { rotation: [0, 0, -0.17] }, { rotation: [0.95, 0, 0] }, { scale: [0.9, 0.9, 0.94] }),
  );
  outfit.add(scarfComposer.build('Outfit.Scarf'));

  // ---- Belt, buckle, and hip pouch --------------------------------------
  const beltComposer = new MeshComposer(context.resources);
  const leather = getProtagonistMaterial(context, palette, 'leather');
  const leatherDark = getProtagonistMaterial(context, palette, 'leatherDark');
  const beltBand = createRadialLoftGeometry({ profile: BELT_PROFILE, radialSegments: 56, subdivisions: 1 });
  beltComposer.add(beltBand, leather);
  const beltFront = radialLoftFrontPoint(BELT_PROFILE, 1.004, 0);
  const beltZ = (beltFront?.z ?? 0.122) + 0.014;
  beltComposer.add(
    createRoundedSlabGeometry({ width: 0.08, height: 0.062, depth: 0.024, exponent: 3.2, segments: 24, bevel: 0.01 }),
    metal,
    createMatrix({ position: [0, 1.004, beltZ] }),
  );
  beltComposer.add(
    createRoundedSlabGeometry({ width: 0.04, height: 0.029, depth: 0.022, exponent: 3, segments: 18, bevel: 0.007 }),
    leatherDark,
    createMatrix({ position: [0, 1.004, beltZ + 0.015] }),
  );
  for (const side of [-1, 1] as const) {
    const studFront = radialLoftFrontPoint(BELT_PROFILE, 1.004, side * 0.095);
    if (!studFront) continue;
    beltComposer.add(
      button,
      metal,
      createMatrix({
        position: [side * 0.095, 1.004, studFront.z + 0.009],
        rotation: [Math.PI / 2, 0, 0],
        scale: [0.62, 0.62, 0.62],
      }),
    );
  }
  outfit.add(beltComposer.build('Outfit.Belt'));

  // ---- Layered petal skirt ----------------------------------------------
  const skirtComposer = new MeshComposer(context.resources);
  const tealFabric = getProtagonistMaterial(context, palette, 'tealFabric');
  const tealPetal = getProtagonistMaterial(context, palette, 'tealPetal');
  const creamPetal = getProtagonistMaterial(context, palette, 'creamPetal');
  const underSkirt = createRadialLoftGeometry({ profile: SKIRT_PROFILE, radialSegments: 64, subdivisions: 2 });
  skirtComposer.add(underSkirt, tealFabric);

  const creamFrond = createBotanicalSurfaceGeometry({
    length: 0.42,
    halfWidth: 0.082,
    arch: 0.052,
    tipLift: 0.014,
    cup: 0.25,
    baseWidth: 0.15,
    profilePower: 0.7,
    ruffleFrequency: 4,
    ruffleAmount: 0.035,
    uSegments: 16,
    vSegments: 8,
    colors: { base: palette.creamShadow, tip: palette.cream, rim: palette.creamLight },
  });
  const tealFrond = createBotanicalSurfaceGeometry({
    length: 0.4,
    halfWidth: 0.108,
    arch: 0.07,
    tipLift: 0.02,
    cup: 0.3,
    baseWidth: 0.16,
    profilePower: 0.68,
    ruffleFrequency: 3,
    ruffleAmount: 0.03,
    uSegments: 16,
    vSegments: 8,
    colors: { base: palette.tealDark, tip: palette.teal, rim: palette.tealLight },
  });
  const rootY = 0.994;
  for (let index = 0; index < 12; index += 1) {
    const angle = ((index + 0.5) / 12) * Math.PI * 2;
    const root = new Vector3(Math.sin(angle) * 0.137, 0.991, Math.cos(angle) * 0.104);
    skirtComposer.add(
      creamFrond,
      creamPetal,
      multiplyMatrices(
        createMatrix({ position: [root.x, root.y, root.z] }),
        { rotation: [0, angle, 0] },
        { rotation: [1.22, 0, 0] },
      ),
    );
  }
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * Math.PI * 2;
    const root = new Vector3(Math.sin(angle) * 0.146, rootY, Math.cos(angle) * 0.11);
    const scale = 1 + Math.sin(index * 2.13) * 0.018;
    skirtComposer.add(
      tealFrond,
      tealPetal,
      multiplyMatrices(
        createMatrix({ position: [root.x, root.y, root.z] }),
        { rotation: [0, angle, 0] },
        { rotation: [1.19, 0, 0] },
        { scale: [scale, scale, scale] },
      ),
    );
  }
  outfit.add(skirtComposer.build('Outfit.Skirt'));

  // ---- Hip pouch ---------------------------------------------------------
  const pouchComposer = new MeshComposer(context.resources);
  const leatherLight = getProtagonistMaterial(context, palette, 'leatherLight');
  const pouch = createRoundedFootprintGeometry({
    width: 0.155,
    depth: 0.085,
    height: 0.145,
    exponent: 3.1,
    segments: 30,
    bevel: 0.024,
  });
  pouch.computeBoundingBox();
  const pouchTop = pouch.boundingBox?.max.y ?? 0.17;
  const pouchFrontZ = pouch.boundingBox?.max.z ?? 0.045;
  const pouchMatrix = createMatrix({ position: [0.188, 0.84, 0.024], rotation: [0, 0.94, 0] });
  pouchComposer.add(pouch, leather, pouchMatrix);
  pouchComposer.add(
    createArchedSlabGeometry({ width: 0.168, height: 0.105, archHeight: 0.035, depth: 0.035, bevel: 0.012, bevelSegments: 2 }),
    leatherLight,
    multiplyMatrices(pouchMatrix, { position: [0, pouchTop - 0.09, pouchFrontZ + 0.006] }),
  );
  pouchComposer.add(
    button,
    metal,
    multiplyMatrices(pouchMatrix, {
      position: [0, pouchTop - 0.085, pouchFrontZ + 0.034],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.74, 0.74, 0.74],
    }),
  );
  outfit.add(pouchComposer.build('Outfit.Pouch'));

  // ---- Small golden leaf charm on the opposite hip -----------------------
  const charmComposer = new MeshComposer(context.resources);
  const charmLeaf = createBotanicalSurfaceGeometry({
    length: 0.058,
    halfWidth: 0.021,
    arch: 0.01,
    tipLift: 0.004,
    cup: 0.25,
    baseWidth: 0.1,
    uSegments: 9,
    vSegments: 5,
  });
  const charmRoot = createMatrix({ position: [-0.162, 0.982, 0.03] });
  charmComposer.add(
    charmLeaf,
    metal,
    multiplyMatrices(charmRoot, { rotation: [0, 0, -0.08] }, { rotation: [1.34, 0, 0] }),
  );
  charmComposer.add(
    knotGeometry,
    ribbonLight,
    multiplyMatrices(charmRoot, { position: [0, -0.008, 0.01], scale: [0.022, 0.024, 0.02] }),
  );
  outfit.add(charmComposer.build('Outfit.Charm'));

  return outfit;
}
