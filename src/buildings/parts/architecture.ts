import { Matrix4, Shape } from 'three';
import {
  createArchedSlabGeometry,
  createBotanicalSurfaceGeometry,
  createExtrudedGeometry,
  createLatheGeometry,
  createOrganicBlobGeometry,
  createRoundedSlabGeometry,
  multiplyMatrices,
} from '../../geometry';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import type { MeshComposer } from '../../procedural/MeshComposer';
import { shadeHex } from '../../materials/color';

export interface WindowAssemblyOptions {
  width: number;
  height: number;
  archHeight?: number;
  frameColor: string;
  frameThickness?: number;
  glassColor?: string;
  mullionColor?: string;
  mullions?: boolean;
  planter?: boolean;
  planterColor?: string;
  blossomColors?: readonly string[];
}

/**
 * Adds a beveled arched window frame, recessed glass pane, optional muntins,
 * and an optional planted flower box. Local origin is the bottom-center of the
 * outer frame on the wall surface; +Z points out of the wall.
 */
export function addArchedWindow(
  context: ProceduralBuildContext,
  composer: MeshComposer,
  parent: Matrix4,
  options: WindowAssemblyOptions,
): void {
  const frameThickness = options.frameThickness ?? Math.max(0.065, options.width * 0.105);
  const frameMaterial = context.materials.getPreset(`trim:${options.frameColor}`, 'paintedWood', {
    color: options.frameColor,
  });
  const glassMaterial = context.materials.getPreset(`glass:${options.glassColor ?? '#b8ecff'}`, 'glass', {
    color: options.glassColor ?? '#b8ecff',
  });
  const mullionMaterial = context.materials.getPreset(
    `mullion:${options.mullionColor ?? options.frameColor}`,
    'paintedWood',
    { color: options.mullionColor ?? options.frameColor },
  );

  const frame = createArchedSlabGeometry({
    width: options.width,
    height: options.height,
    archHeight: options.archHeight,
    depth: 0.14,
    frameThickness,
    bevel: 0.022,
    bevelSegments: 2,
  });
  composer.add(frame, frameMaterial, multiplyMatrices(parent, { position: [0, 0, 0.052] }));

  const inset = frameThickness * 0.82;
  const glass = createArchedSlabGeometry({
    width: options.width,
    height: options.height,
    archHeight: options.archHeight,
    inset,
    depth: 0.034,
    bevel: 0,
  });
  composer.add(
    glass,
    glassMaterial,
    multiplyMatrices(parent, { position: [0, 0, 0.034] }),
    { castShadow: false, receiveShadow: false },
  );

  if (options.mullions ?? true) {
    const barThickness = Math.max(0.04, frameThickness * 0.42);
    const barHeight = Math.max(0.1, options.height - inset * 1.9);
    const vertical = createRoundedSlabGeometry({
      width: barThickness,
      height: barHeight,
      depth: 0.045,
      exponent: 4,
      segments: 12,
      bevel: 0.01,
    });
    composer.add(
      vertical,
      mullionMaterial,
      multiplyMatrices(parent, { position: [0, inset + barHeight / 2, 0.074] }),
    );

    const barWidth = Math.max(0.1, options.width - inset * 1.9);
    const horizontal = createRoundedSlabGeometry({
      width: barWidth,
      height: barThickness,
      depth: 0.045,
      exponent: 4,
      segments: 12,
      bevel: 0.01,
    });
    composer.add(
      horizontal,
      mullionMaterial,
      multiplyMatrices(parent, { position: [0, options.height * 0.44, 0.074] }),
    );
  }

  if (options.planter) addFlowerBox(context, composer, parent, options);
}

function addFlowerBox(
  context: ProceduralBuildContext,
  composer: MeshComposer,
  parent: Matrix4,
  options: WindowAssemblyOptions,
): void {
  const planterColor = options.planterColor ?? '#fff2dd';
  const planterMaterial = context.materials.getPreset(`planter:${planterColor}`, 'paintedWood', {
    color: planterColor,
  });
  const soilMaterial = context.materials.getPreset('soil:window-box', 'soil', { color: '#8b6768' });
  const boxWidth = options.width * 1.12;
  const box = createRoundedSlabGeometry({
    width: boxWidth,
    height: 0.21,
    depth: 0.27,
    exponent: 4.4,
    segments: 24,
    bevel: 0.035,
  });
  composer.add(box, planterMaterial, multiplyMatrices(parent, { position: [0, -0.14, 0.14] }));

  const soil = createRoundedSlabGeometry({
    width: boxWidth * 0.9,
    height: 0.035,
    depth: 0.2,
    exponent: 4,
    segments: 20,
    bevel: 0.01,
  });
  composer.add(soil, soilMaterial, multiplyMatrices(parent, { position: [0, -0.04, 0.15] }));

  const leafMaterial = context.materials.getPreset('leaf:window-box', 'leaf', { color: '#75cfa6' });
  const leafGeometry = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 9,
    heightSegments: 5,
    lobes: 4,
    lobeAmplitude: 0.1,
    noiseAmplitude: 0.03,
    seed: 4,
  });
  const blossomGeometry = createOrganicBlobGeometry({
    radius: 1,
    widthSegments: 9,
    heightSegments: 6,
    lobes: 5,
    lobeAmplitude: 0.16,
    noiseAmplitude: 0.04,
    seed: 9,
  });
  const colors = options.blossomColors ?? ['#ff9fc5', '#ffd76f', '#c9a7ff'];

  const count = Math.max(3, Math.round(boxWidth / 0.2));
  for (let index = 0; index < count; index += 1) {
    const t = count === 1 ? 0.5 : index / (count - 1);
    const x = (t - 0.5) * boxWidth * 0.72;
    const y = -0.005 + Math.sin(t * Math.PI) * 0.035;
    const z = 0.17 + Math.cos(t * Math.PI * 2) * 0.025;
    const scale = 0.068 + (index % 2) * 0.012;
    composer.add(
      leafGeometry,
      leafMaterial,
      multiplyMatrices(parent, {
        position: [x + (index % 2 === 0 ? -0.03 : 0.03), y - 0.025, z - 0.025],
        rotation: [0.2, index * 1.3, index % 2 === 0 ? -0.35 : 0.35],
        scale: [scale * 1.25, scale * 0.55, scale],
      }),
    );
    const color = colors[index % colors.length] ?? '#ff9fc5';
    const blossomMaterial = context.materials.getPreset(`petal:${color}`, 'petal', { color });
    composer.add(
      blossomGeometry,
      blossomMaterial,
      multiplyMatrices(parent, {
        position: [x, y + 0.03, z + 0.035],
        rotation: [0, index * 0.8, 0],
        scale,
      }),
    );
  }
}

export interface DoorAssemblyOptions {
  width: number;
  height: number;
  archHeight?: number;
  color: string;
  frameColor: string;
  accentColor?: string;
  knobColor?: string;
  panels?: boolean;
  step?: boolean;
  stepColor?: string;
  stepDepth?: number;
}

/** Beveled arched door with raised inset panels, turned knob, and stone step. */
export function addArchedDoor(
  context: ProceduralBuildContext,
  composer: MeshComposer,
  parent: Matrix4,
  options: DoorAssemblyOptions,
): void {
  const frameColor = options.frameColor;
  const frameMaterial = context.materials.getPreset(`trim:${frameColor}`, 'paintedWood', { color: frameColor });
  const doorMaterial = context.materials.getPreset(`door:${options.color}`, 'paintedWood', {
    color: options.color,
    roughness: 0.43,
    clearcoat: 0.3,
  });
  const accent = options.accentColor ?? shadeHex(options.color, -0.12);
  const accentMaterial = context.materials.getPreset(`door-panel:${accent}`, 'paintedWood', {
    color: accent,
    roughness: 0.46,
  });
  const knobColor = options.knobColor ?? '#f2c96d';
  const knobMaterial = context.materials.getPreset(`metal:${knobColor}`, 'decorativeMetal', {
    color: knobColor,
  });

  const frameThickness = Math.max(0.085, options.width * 0.105);
  const frame = createArchedSlabGeometry({
    width: options.width + frameThickness * 2,
    height: options.height + frameThickness,
    archHeight: options.archHeight,
    depth: 0.17,
    frameThickness,
    bevel: 0.026,
    bevelSegments: 2,
  });
  composer.add(frame, frameMaterial, multiplyMatrices(parent, { position: [0, 0, 0.055] }));

  const panel = createArchedSlabGeometry({
    width: options.width,
    height: options.height,
    archHeight: options.archHeight,
    depth: 0.125,
    bevel: 0.026,
    bevelSegments: 2,
  });
  composer.add(panel, doorMaterial, multiplyMatrices(parent, { position: [0, 0.035, 0.075] }));

  if (options.panels ?? true) {
    const panelWidth = options.width * 0.56;
    const lowerHeight = options.height * 0.24;
    const lower = createRoundedSlabGeometry({
      width: panelWidth,
      height: lowerHeight,
      depth: 0.032,
      exponent: 3.6,
      segments: 20,
      bevel: 0.015,
    });
    composer.add(
      lower,
      accentMaterial,
      multiplyMatrices(parent, { position: [0, 0.07 + options.height * 0.24, 0.145] }),
    );
    const upperHeight = options.height * 0.3;
    const upper = createRoundedSlabGeometry({
      width: panelWidth,
      height: upperHeight,
      depth: 0.032,
      exponent: 3.2,
      segments: 20,
      bevel: 0.015,
    });
    composer.add(
      upper,
      accentMaterial,
      multiplyMatrices(parent, { position: [0, 0.07 + options.height * 0.55, 0.145] }),
    );
  }

  const plate = createRoundedSlabGeometry({
    width: 0.115,
    height: 0.22,
    depth: 0.028,
    exponent: 2.8,
    segments: 16,
    bevel: 0.01,
  });
  const knobX = options.width * 0.28;
  const knobY = options.height * 0.43;
  composer.add(plate, knobMaterial, multiplyMatrices(parent, { position: [knobX, knobY, 0.14] }));

  const knob = createLatheGeometry(
    [
      [0, 0],
      [0.055, 0.008],
      [0.075, 0.04],
      [0.07, 0.085],
      [0.045, 0.11],
      [0, 0.118],
    ],
    { segments: 16 },
  );
  composer.add(
    knob,
    knobMaterial,
    multiplyMatrices(parent, {
      position: [knobX, knobY, 0.15],
      rotation: [Math.PI / 2, 0, 0],
    }),
  );

  if (options.step ?? true) {
    const stepColor = options.stepColor ?? '#d7d4e8';
    const stepMaterial = context.materials.getPreset(`stone:${stepColor}`, 'stone', { color: stepColor });
    const step = createRoundedSlabGeometry({
      width: options.width + 0.42,
      height: 0.12,
      depth: options.stepDepth ?? 0.52,
      exponent: 4.2,
      segments: 24,
      bevel: 0.035,
    });
    composer.add(step, stepMaterial, multiplyMatrices(parent, { position: [0, -0.005, 0.24] }));
  }
}

export interface AwningOptions {
  width: number;
  depth: number;
  drop: number;
  stripes: number;
  colorA: string;
  colorB: string;
  thickness?: number;
  valance?: boolean;
}

/**
 * Striped curved fabric awning with rounded hanging valance tabs. Alternating
 * strips reuse two cached materials, which the composer merges by material.
 */
export function addStripedAwning(
  context: ProceduralBuildContext,
  composer: MeshComposer,
  parent: Matrix4,
  options: AwningOptions,
): void {
  const stripes = Math.max(2, Math.floor(options.stripes));
  const thickness = options.thickness ?? 0.055;
  const stripWidth = options.width / stripes;
  const shape = createRoundedAwningShape(options.depth, options.drop, thickness);
  const stripGeometry = createExtrudedGeometry(shape, {
    depth: stripWidth + 0.012,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
    steps: 1,
  });
  stripGeometry.rotateY(-Math.PI / 2);
  stripGeometry.translate(stripWidth / 2, 0, 0);
  stripGeometry.computeBoundingBox();
  stripGeometry.computeBoundingSphere();

  const materialA = context.materials.getPreset(`awning:${options.colorA}`, 'roofCanvas', {
    color: options.colorA,
    roughness: 0.62,
    sheen: 0.4,
  });
  const materialB = context.materials.getPreset(`awning:${options.colorB}`, 'roofCanvas', {
    color: options.colorB,
    roughness: 0.62,
    sheen: 0.4,
  });
  const tabGeometry = createRoundedSlabGeometry({
    width: stripWidth * 0.92,
    height: 0.2,
    depth: 0.055,
    exponent: 2.25,
    segments: 18,
    bevel: 0.018,
  });

  for (let index = 0; index < stripes; index += 1) {
    const material = index % 2 === 0 ? materialA : materialB;
    const x = -options.width / 2 + stripWidth * (index + 0.5);
    composer.add(stripGeometry, material, multiplyMatrices(parent, { position: [x, 0, 0] }));
    if (options.valance ?? true) {
      composer.add(
        tabGeometry,
        material,
        multiplyMatrices(parent, { position: [x, -options.drop - 0.085, options.depth - 0.015] }),
      );
    }
  }
}

function createRoundedAwningShape(depth: number, drop: number, thickness: number) {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(depth * 0.58, -drop * 0.28, depth, -drop);
  shape.lineTo(depth, -drop - thickness);
  shape.quadraticCurveTo(depth * 0.58, -drop * 0.28 - thickness, 0, -thickness);
  shape.closePath();
  return shape;
}

export interface FlowerEmblemOptions {
  radius: number;
  petalColor: string;
  centerColor?: string;
  petalCount?: number;
}

/** Small sculpted blossom used as a shop sign emblem or facade ornament. */
export function addFlowerEmblem(
  context: ProceduralBuildContext,
  composer: MeshComposer,
  parent: Matrix4,
  options: FlowerEmblemOptions,
): void {
  const count = Math.max(4, Math.floor(options.petalCount ?? 6));
  const petalMaterial = context.materials.getPreset(`emblem-petal:${options.petalColor}`, 'petal', {
    color: options.petalColor,
  });
  const centerMaterial = context.materials.getPreset(
    `metal:${options.centerColor ?? '#f2c96d'}`,
    'decorativeMetal',
    { color: options.centerColor ?? '#f2c96d' },
  );
  const petalGeometry = createBotanicalSurfaceGeometry({
    length: options.radius,
    halfWidth: options.radius * 0.42,
    arch: options.radius * 0.14,
    tipLift: options.radius * 0.08,
    cup: 0.5,
    baseWidth: 0.1,
    uSegments: 10,
    vSegments: 6,
  });
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    composer.add(
      petalGeometry,
      petalMaterial,
      multiplyMatrices(parent, {
        rotation: [Math.PI / 2, 0, angle],
      }),
    );
  }
  const center = createLatheGeometry(
    [
      [0, 0],
      [options.radius * 0.32, 0],
      [options.radius * 0.38, options.radius * 0.12],
      [options.radius * 0.28, options.radius * 0.26],
      [0, options.radius * 0.3],
    ],
    { segments: 16 },
  );
  composer.add(
    center,
    centerMaterial,
    multiplyMatrices(parent, { rotation: [Math.PI / 2, 0, 0], position: [0, 0, 0.015] }),
  );
}
