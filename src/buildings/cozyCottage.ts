import { Matrix4, type Group } from 'three';
import {
  applyVerticalGradient,
  createBellRoofGeometry,
  createLatheGeometry,
  createMatrix,
  createRoundedFootprintGeometry,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';
import { addArchedDoor, addArchedWindow } from './parts/architecture';

export interface CottagePalette {
  wall: string;
  trim: string;
  roof: string;
  roofLight: string;
  roofShadow: string;
  foundation: string;
  door: string;
  doorAccent: string;
  glass: string;
  planter: string;
  knob: string;
  blossomA: string;
  blossomB: string;
  blossomC: string;
}

export interface CozyCottageConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofOverhang: number;
  roofFlutes: number;
  doorWidth: number;
  doorHeight: number;
  windowWidth: number;
  windowHeight: number;
  windowCount: number;
  planterBoxes: boolean;
  palette: CottagePalette;
}

export const cozyCottageDefaults: Readonly<CozyCottageConfig> = Object.freeze({
  width: 3.25,
  depth: 2.75,
  wallHeight: 2,
  roofHeight: 1.55,
  roofOverhang: 0.34,
  roofFlutes: 12,
  doorWidth: 0.82,
  doorHeight: 1.24,
  windowWidth: 0.72,
  windowHeight: 0.95,
  windowCount: 4,
  planterBoxes: true,
  palette: Object.freeze({
    wall: '#fff0da',
    trim: '#fffaf0',
    roof: '#f39ab8',
    roofLight: '#ffd3df',
    roofShadow: '#d67b9f',
    foundation: '#c9c4dd',
    door: '#7fcbb5',
    doorAccent: '#5eaa98',
    glass: '#b6ebf5',
    planter: '#ffe1c9',
    knob: '#f2c96d',
    blossomA: '#ff9fc5',
    blossomB: '#ffd76f',
    blossomC: '#c7a6ff',
  }),
});

export const cozyCottageAsset = defineProceduralAsset<CozyCottageConfig>({
  kind: 'building.cozy-cottage',
  displayName: 'Cozy Cottage',
  revision: 1,
  tags: ['building', 'cottage', 'architecture', 'procedural'],
  defaultConfig: cozyCottageDefaults,
  build(config, context): Group {
    validateCottageConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('cottage-architecture');
    const palette = config.palette;
    const foundationMaterial = context.materials.getPreset(`stone:${palette.foundation}`, 'stone', {
      color: palette.foundation,
    });
    const wallMaterial = context.materials.getPreset(`wall:${palette.wall}`, 'paintedWood', {
      color: palette.wall,
      roughness: 0.53,
      clearcoat: 0.18,
    });
    const roofMaterial = context.materials.getPreset(`roof-thatch:${palette.roof}`, 'roofThatch', {
      color: '#ffffff',
      vertexColors: true,
      sheenColor: palette.roofLight,
      sheen: 0.38,
    });
    const metalMaterial = context.materials.getPreset(`metal:${palette.knob}`, 'decorativeMetal', {
      color: palette.knob,
    });

    const foundation = createRoundedFootprintGeometry({
      width: config.width + 0.24,
      depth: config.depth + 0.24,
      height: 0.34,
      exponent: 4,
      segments: 56,
      bevel: 0.08,
    });
    composer.add(foundation, foundationMaterial);

    const walls = createRoundedFootprintGeometry({
      width: config.width,
      depth: config.depth,
      height: config.wallHeight - 0.18,
      exponent: 4,
      segments: 56,
      bevel: 0.11,
    });
    composer.add(walls, wallMaterial, createMatrix({ position: [0, 0.18, 0] }));
    walls.computeBoundingBox();
    const frontZ = walls.boundingBox?.max.z ?? config.depth / 2;
    const sideX = walls.boundingBox?.max.x ?? config.width / 2;

    const roofHeight = config.roofHeight * random.range(0.97, 1.04);
    const roof = createBellRoofGeometry({
      radiusX: config.width / 2 + config.roofOverhang,
      radiusZ: config.depth / 2 + config.roofOverhang,
      height: roofHeight,
      radialSegments: 64,
      flutes: config.roofFlutes,
      fluteAmplitude: 0.034,
    });
    applyVerticalGradient(roof, [
      { offset: 0, color: palette.roofShadow },
      { offset: 0.38, color: palette.roof },
      { offset: 1, color: palette.roofLight },
    ]);
    const roofBaseY = config.wallHeight - 0.07;
    composer.add(
      roof,
      roofMaterial,
      createMatrix({ position: [0, roofBaseY, 0], rotation: [0, random.range(0, Math.PI * 2), 0] }),
    );

    const finial = createLatheGeometry(
      [
        [0, 0],
        [0.14, 0.01],
        [0.19, 0.07],
        [0.15, 0.15],
        [0.07, 0.2],
        [0.055, 0.27],
        [0.1, 0.34],
        [0.055, 0.41],
        [0, 0.46],
      ],
      { segments: 20 },
    );
    composer.add(finial, metalMaterial, createMatrix({ position: [0, roofBaseY + roofHeight - 0.055, 0] }));

    const doorBottom = 0.3;
    const doorMatrix = createMatrix({ position: [0, doorBottom, frontZ - 0.015] });
    addArchedDoor(context, composer, doorMatrix, {
      width: config.doorWidth,
      height: config.doorHeight,
      color: palette.door,
      frameColor: palette.trim,
      accentColor: palette.doorAccent,
      knobColor: palette.knob,
      stepColor: palette.foundation,
    });

    const windowBottom = 1.03;
    const frontWindowOffset = config.width * 0.31;
    const windowColors = [palette.blossomA, palette.blossomB, palette.blossomC] as const;
    const addWindow = (parent: Matrix4): void => {
      addArchedWindow(context, composer, parent, {
        width: config.windowWidth,
        height: config.windowHeight,
        frameColor: palette.trim,
        glassColor: palette.glass,
        mullionColor: palette.trim,
        planter: config.planterBoxes,
        planterColor: palette.planter,
        blossomColors: windowColors,
      });
    };

    if (config.windowCount >= 1) {
      addWindow(createMatrix({ position: [-frontWindowOffset, windowBottom, frontZ - 0.062] }));
    }
    if (config.windowCount >= 2) {
      addWindow(createMatrix({ position: [frontWindowOffset, windowBottom, frontZ - 0.062] }));
    }
    if (config.windowCount >= 3) {
      addWindow(createMatrix({ position: [sideX - 0.06, windowBottom, -0.08], rotation: [0, Math.PI / 2, 0] }));
    }
    if (config.windowCount >= 4) {
      addWindow(createMatrix({ position: [-sideX + 0.06, windowBottom, -0.08], rotation: [0, -Math.PI / 2, 0] }));
    }

    return composer.build('CozyCottage');
  },
});

export function validateCottageConfig(config: Readonly<CozyCottageConfig>): void {
  if (config.width < 2 || config.width > 6 || config.depth < 2 || config.depth > 6) {
    throw new RangeError('Cozy Cottage width and depth must be between 2 and 6 meters.');
  }
  if (config.wallHeight < 1.3 || config.wallHeight > 5) {
    throw new RangeError('Cozy Cottage wallHeight must be between 1.3 and 5 meters.');
  }
  if (config.roofHeight < 0.6 || config.roofHeight > 4 || config.roofOverhang < 0.1) {
    throw new RangeError('Cozy Cottage roof dimensions are outside supported limits.');
  }
  if (config.doorWidth <= 0.4 || config.doorWidth > config.width * 0.45 || config.doorHeight < 0.8) {
    throw new RangeError('Cozy Cottage door does not fit the facade.');
  }
  if (config.windowWidth <= 0.25 || config.windowHeight <= 0.3 || config.windowWidth > config.width * 0.4) {
    throw new RangeError('Cozy Cottage window dimensions are invalid.');
  }
  if (!Number.isInteger(config.windowCount) || config.windowCount < 0 || config.windowCount > 4) {
    throw new RangeError('Cozy Cottage windowCount must be an integer from 0 to 4.');
  }
  if (!Number.isInteger(config.roofFlutes) || config.roofFlutes < 0 || config.roofFlutes > 32) {
    throw new RangeError('Cozy Cottage roofFlutes must be an integer from 0 to 32.');
  }
}
