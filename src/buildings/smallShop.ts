import type { Group } from 'three';
import {
  applyVerticalGradient,
  createCurvedGableRoofGeometry,
  createGablePanelGeometry,
  createLatheGeometry,
  createMatrix,
  createRidgeCapGeometry,
  createRoundedFootprintGeometry,
  createRoundedSlabGeometry,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';
import {
  addArchedDoor,
  addArchedWindow,
  addFlowerEmblem,
  addStripedAwning,
} from './parts/architecture';

export interface ShopPalette {
  wall: string;
  trim: string;
  roof: string;
  roofLight: string;
  roofShadow: string;
  foundation: string;
  door: string;
  doorAccent: string;
  glass: string;
  awningA: string;
  awningB: string;
  sign: string;
  emblem: string;
  knob: string;
}

export interface SmallShopConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofOverhang: number;
  doorWidth: number;
  doorHeight: number;
  displayWindowWidth: number;
  displayWindowHeight: number;
  awningDepth: number;
  awningDrop: number;
  awningStripes: number;
  awningY: number;
  palette: ShopPalette;
}

export const smallShopDefaults: Readonly<SmallShopConfig> = Object.freeze({
  width: 3.7,
  depth: 2.6,
  wallHeight: 2.15,
  roofHeight: 1.22,
  roofOverhang: 0.38,
  doorWidth: 0.8,
  doorHeight: 1.23,
  displayWindowWidth: 1.38,
  displayWindowHeight: 1.04,
  awningDepth: 0.56,
  awningDrop: 0.28,
  awningStripes: 7,
  awningY: 1.69,
  palette: Object.freeze({
    wall: '#ffe6bf',
    trim: '#fffaf0',
    roof: '#f5a48e',
    roofLight: '#ffd3c2',
    roofShadow: '#d77f79',
    foundation: '#c8c5df',
    door: '#73bfb3',
    doorAccent: '#519c93',
    glass: '#b8ebf7',
    awningA: '#f590b4',
    awningB: '#fff2d8',
    sign: '#fff6e3',
    emblem: '#ff8fb5',
    knob: '#f2c96d',
  }),
});

export const smallShopAsset = defineProceduralAsset<SmallShopConfig>({
  kind: 'building.small-shop',
  displayName: 'Small Shop',
  revision: 1,
  tags: ['building', 'shop', 'architecture', 'procedural'],
  defaultConfig: smallShopDefaults,
  build(config, context): Group {
    validateShopConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('shop-architecture');
    const foundationMaterial = context.materials.getPreset(`stone:${palette.foundation}`, 'stone', {
      color: palette.foundation,
    });
    const wallMaterial = context.materials.getPreset(`wall:${palette.wall}`, 'paintedWood', {
      color: palette.wall,
      roughness: 0.5,
      clearcoat: 0.2,
    });
    const roofMaterial = context.materials.getPreset(`roof-tile:${palette.roof}`, 'roofTile', {
      color: '#ffffff',
      vertexColors: true,
      sheenColor: palette.roofLight,
    });
    const roofTrimMaterial = context.materials.getPreset(`roof-trim:${palette.roofLight}`, 'roofTile', {
      color: palette.roofLight,
      roughness: 0.4,
      clearcoat: 0.28,
    });
    const metalMaterial = context.materials.getPreset(`metal:${palette.knob}`, 'decorativeMetal', {
      color: palette.knob,
    });
    const signMaterial = context.materials.getPreset(`sign:${palette.sign}`, 'paintedWood', {
      color: palette.sign,
      roughness: 0.4,
      clearcoat: 0.34,
    });

    const foundation = createRoundedFootprintGeometry({
      width: config.width + 0.24,
      depth: config.depth + 0.22,
      height: 0.32,
      exponent: 4.4,
      segments: 56,
      bevel: 0.08,
    });
    composer.add(foundation, foundationMaterial);

    const walls = createRoundedFootprintGeometry({
      width: config.width,
      depth: config.depth,
      height: config.wallHeight - 0.16,
      exponent: 4.5,
      segments: 56,
      bevel: 0.1,
    });
    composer.add(walls, wallMaterial, createMatrix({ position: [0, 0.16, 0] }));
    walls.computeBoundingBox();
    const frontZ = walls.boundingBox?.max.z ?? config.depth / 2;
    const sideX = walls.boundingBox?.max.x ?? config.width / 2;

    const roofDepth = config.depth + 0.48;
    const roofBaseY = config.wallHeight - 0.055;
    const roofRise = config.roofHeight * random.range(0.97, 1.03);
    const roofProfile = {
      width: config.width,
      rise: roofRise,
      eaveOverhang: config.roofOverhang,
      controlX: 0.52,
      controlY: 0.3,
    } as const;
    const roof = createCurvedGableRoofGeometry({
      ...roofProfile,
      depth: roofDepth,
      thickness: 0.18,
      bevel: 0.028,
    });
    applyVerticalGradient(roof, [
      { offset: 0, color: palette.roofShadow },
      { offset: 0.45, color: palette.roof },
      { offset: 1, color: palette.roofLight },
    ]);
    composer.add(roof, roofMaterial, createMatrix({ position: [0, roofBaseY, 0] }));

    const gable = createGablePanelGeometry({
      ...roofProfile,
      thickness: 0.14,
      bevel: 0.022,
    });
    composer.add(gable, wallMaterial, createMatrix({ position: [0, roofBaseY, frontZ - 0.05] }));
    composer.add(gable, wallMaterial, createMatrix({ position: [0, roofBaseY, -frontZ + 0.05] }));

    const ridge = createRidgeCapGeometry(roofDepth + 0.035, 0.105);
    composer.add(ridge, roofTrimMaterial, createMatrix({ position: [0, roofBaseY + roofRise + 0.012, 0] }));

    const ridgeKnob = createLatheGeometry(
      [
        [0, 0],
        [0.09, 0.01],
        [0.125, 0.055],
        [0.1, 0.12],
        [0.05, 0.16],
        [0.035, 0.2],
        [0, 0.225],
      ],
      { segments: 16 },
    );
    composer.add(
      ridgeKnob,
      metalMaterial,
      createMatrix({ position: [0, roofBaseY + roofRise + 0.06, roofDepth / 2 - 0.02] }),
    );
    composer.add(
      ridgeKnob,
      metalMaterial,
      createMatrix({ position: [0, roofBaseY + roofRise + 0.06, -roofDepth / 2 + 0.02] }),
    );

    const doorBottom = 0.27;
    addArchedDoor(context, composer, createMatrix({ position: [-config.width * 0.23, doorBottom, frontZ - 0.015] }), {
      width: config.doorWidth,
      height: config.doorHeight,
      color: palette.door,
      frameColor: palette.trim,
      accentColor: palette.doorAccent,
      knobColor: palette.knob,
      stepColor: palette.foundation,
    });

    const displayX = config.width * 0.17;
    const displayBottom = 0.83;
    addArchedWindow(
      context,
      composer,
      createMatrix({ position: [displayX, displayBottom, frontZ - 0.05] }),
      {
        width: config.displayWindowWidth,
        height: config.displayWindowHeight,
        archHeight: config.displayWindowWidth * 0.32,
        frameColor: palette.trim,
        glassColor: palette.glass,
        mullionColor: palette.trim,
        planter: true,
        planterColor: palette.awningB,
        blossomColors: [palette.awningA, palette.emblem, palette.knob],
      },
    );

    addArchedWindow(
      context,
      composer,
      createMatrix({ position: [sideX - 0.06, 1.02, 0.12], rotation: [0, Math.PI / 2, 0] }),
      {
        width: 0.72,
        height: 0.9,
        frameColor: palette.trim,
        glassColor: palette.glass,
        mullionColor: palette.trim,
      },
    );

    addArchedWindow(
      context,
      composer,
      createMatrix({ position: [0, config.wallHeight + 0.25, frontZ + 0.012] }),
      {
        width: 0.46,
        height: 0.54,
        archHeight: 0.23,
        frameColor: palette.trim,
        frameThickness: 0.06,
        glassColor: palette.glass,
        mullionColor: palette.trim,
      },
    );

    addStripedAwning(context, composer, createMatrix({ position: [0, config.awningY, frontZ + 0.015] }), {
      width: config.width * 0.86,
      depth: config.awningDepth,
      drop: config.awningDrop,
      stripes: config.awningStripes,
      colorA: palette.awningA,
      colorB: palette.awningB,
    });

    const signY = config.wallHeight - 0.22;
    const signBorder = createRoundedSlabGeometry({
      width: 1.62,
      height: 0.49,
      depth: 0.075,
      exponent: 3,
      segments: 32,
      bevel: 0.025,
    });
    composer.add(signBorder, metalMaterial, createMatrix({ position: [0, signY, frontZ + 0.06] }));
    const signBoard = createRoundedSlabGeometry({
      width: 1.5,
      height: 0.39,
      depth: 0.11,
      exponent: 3,
      segments: 32,
      bevel: 0.028,
    });
    composer.add(signBoard, signMaterial, createMatrix({ position: [0, signY, frontZ + 0.085] }));
    addFlowerEmblem(context, composer, createMatrix({ position: [0, signY, frontZ + 0.155] }), {
      radius: 0.155,
      petalColor: palette.emblem,
      centerColor: palette.knob,
      petalCount: 6,
    });

    return composer.build('SmallShop');
  },
});

export function validateShopConfig(config: Readonly<SmallShopConfig>): void {
  if (config.width < 2.4 || config.width > 7 || config.depth < 2 || config.depth > 6) {
    throw new RangeError('Small Shop width and depth are outside supported limits.');
  }
  if (config.wallHeight < 1.6 || config.wallHeight > 5) {
    throw new RangeError('Small Shop wallHeight must be between 1.6 and 5 meters.');
  }
  if (config.roofHeight < 0.6 || config.roofHeight > 3.5 || config.roofOverhang < 0.1) {
    throw new RangeError('Small Shop roof dimensions are outside supported limits.');
  }
  if (config.doorWidth <= 0.4 || config.doorHeight < 0.8 || config.doorWidth > config.width * 0.4) {
    throw new RangeError('Small Shop door does not fit the facade.');
  }
  if (config.displayWindowWidth <= 0.4 || config.displayWindowHeight < 0.4) {
    throw new RangeError('Small Shop display window dimensions are invalid.');
  }
  if (config.awningDepth <= 0.1 || config.awningDrop <= 0.05 || !Number.isInteger(config.awningStripes) || config.awningStripes < 2) {
    throw new RangeError('Small Shop awning configuration is invalid.');
  }
  if (config.awningY <= 0.6 || config.awningY >= config.wallHeight) {
    throw new RangeError('Small Shop awningY must lie on the facade.');
  }
}
