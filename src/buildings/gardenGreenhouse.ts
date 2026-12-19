import { Vector3, type Group } from 'three';
import {
  createCurvedGableRoofGeometry,
  createCurvedSweepFromPoints,
  createLatheGeometry,
  createMatrix,
  createRidgeCapGeometry,
  createRoundedFootprintGeometry,
  sampleCurvedRoofProfile,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';
import { addArchedDoor, addArchedWindow } from './parts/architecture';

export interface GreenhousePalette {
  base: string;
  trim: string;
  frame: string;
  glass: string;
  door: string;
  doorAccent: string;
  foundation: string;
  knob: string;
  blossomA: string;
  blossomB: string;
  blossomC: string;
}

export interface GardenGreenhouseConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofRise: number;
  ribCount: number;
  ribRadius: number;
  doorWidth: number;
  doorHeight: number;
  sideWindowCount: number;
  palette: GreenhousePalette;
}

export const gardenGreenhouseDefaults: Readonly<GardenGreenhouseConfig> = Object.freeze({
  width: 3.7,
  depth: 2.8,
  wallHeight: 1.18,
  roofRise: 1.48,
  ribCount: 7,
  ribRadius: 0.045,
  doorWidth: 0.82,
  doorHeight: 0.94,
  sideWindowCount: 2,
  palette: Object.freeze({
    base: '#e2f1e5',
    trim: '#fffaf0',
    frame: '#fffaf0',
    glass: '#aee9f2',
    door: '#78c8b2',
    doorAccent: '#58a897',
    foundation: '#c9c4dd',
    knob: '#f2c96d',
    blossomA: '#ff9fc5',
    blossomB: '#ffd76f',
    blossomC: '#c7a6ff',
  }),
});

const VAULT_PROFILE = Object.freeze({
  controlX: 0.55,
  controlY: 0.92,
  eaveOverhang: 0.085,
});

export const gardenGreenhouseAsset = defineProceduralAsset<GardenGreenhouseConfig>({
  kind: 'building.garden-greenhouse',
  displayName: 'Garden Greenhouse',
  revision: 1,
  tags: ['building', 'greenhouse', 'glass', 'architecture', 'procedural'],
  defaultConfig: gardenGreenhouseDefaults,
  build(config, context): Group {
    validateGreenhouseConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('greenhouse-architecture');
    const foundationMaterial = context.materials.getPreset(`stone:${palette.foundation}`, 'stone', {
      color: palette.foundation,
    });
    const baseMaterial = context.materials.getPreset(`wall:${palette.base}`, 'paintedWood', {
      color: palette.base,
      roughness: 0.52,
      clearcoat: 0.18,
    });
    const frameMaterial = context.materials.getPreset(`trim:${palette.frame}`, 'paintedWood', {
      color: palette.frame,
      roughness: 0.42,
      clearcoat: 0.25,
    });
    const glassMaterial = context.materials.getPreset(`glass:${palette.glass}`, 'glass', {
      color: palette.glass,
      opacity: 0.31,
    });
    const metalMaterial = context.materials.getPreset(`metal:${palette.knob}`, 'decorativeMetal', {
      color: palette.knob,
    });

    const foundation = createRoundedFootprintGeometry({
      width: config.width + 0.24,
      depth: config.depth + 0.22,
      height: 0.25,
      exponent: 4.4,
      segments: 56,
      bevel: 0.07,
    });
    composer.add(foundation, foundationMaterial);

    const walls = createRoundedFootprintGeometry({
      width: config.width,
      depth: config.depth,
      height: config.wallHeight - 0.13,
      exponent: 4.4,
      segments: 56,
      bevel: 0.1,
    });
    composer.add(walls, baseMaterial, createMatrix({ position: [0, 0.13, 0] }));
    walls.computeBoundingBox();
    const frontZ = walls.boundingBox?.max.z ?? config.depth / 2;
    const sideX = walls.boundingBox?.max.x ?? config.width / 2;

    const roofBaseY = config.wallHeight - 0.035;
    const roofDepth = config.depth + 0.16;
    const roofRise = config.roofRise * random.range(0.97, 1.03);
    const vault = createCurvedGableRoofGeometry({
      width: config.width,
      depth: roofDepth,
      rise: roofRise,
      thickness: 0.064,
      ...VAULT_PROFILE,
      bevel: 0.016,
      curveSegments: 22,
    });
    composer.add(vault, glassMaterial, createMatrix({ position: [0, roofBaseY, 0] }), {
      castShadow: false,
      receiveShadow: false,
    });

    const profile = sampleCurvedRoofProfile({
      width: config.width,
      rise: roofRise,
      ...VAULT_PROFILE,
      samples: 10,
    });
    const ribCount = Math.max(2, Math.floor(config.ribCount));
    for (let index = 0; index < ribCount; index += 1) {
      const t = ribCount === 1 ? 0.5 : index / (ribCount - 1);
      const z = (t - 0.5) * (roofDepth - 0.03);
      const points = profile.map(
        (sample) => new Vector3(sample.x, roofBaseY + sample.y + config.ribRadius * 0.45, z),
      );
      const rib = createCurvedSweepFromPoints(points, config.ribRadius);
      composer.add(rib, frameMaterial);
    }

    const ridge = createRidgeCapGeometry(roofDepth + 0.03, config.ribRadius * 1.08);
    composer.add(ridge, frameMaterial, createMatrix({ position: [0, roofBaseY + roofRise + 0.035, 0] }));

    const eaveHalf = config.width / 2 + VAULT_PROFILE.eaveOverhang;
    for (const sign of [-1, 1] as const) {
      const eaveRail = createRidgeCapGeometry(roofDepth + 0.025, config.ribRadius * 0.92);
      composer.add(eaveRail, frameMaterial, createMatrix({ position: [sign * eaveHalf, roofBaseY + 0.025, 0] }));
    }

    const finial = createLatheGeometry(
      [
        [0, 0],
        [0.085, 0.012],
        [0.115, 0.06],
        [0.09, 0.12],
        [0.05, 0.16],
        [0.035, 0.2],
        [0, 0.225],
      ],
      { segments: 16 },
    );
    composer.add(
      finial,
      metalMaterial,
      createMatrix({ position: [0, roofBaseY + roofRise + 0.07, roofDepth / 2 - 0.015] }),
    );

    const doorBottom = 0.15;
    addArchedDoor(context, composer, createMatrix({ position: [0, doorBottom, frontZ - 0.015] }), {
      width: config.doorWidth,
      height: config.doorHeight,
      color: palette.door,
      frameColor: palette.trim,
      accentColor: palette.doorAccent,
      knobColor: palette.knob,
      stepColor: palette.foundation,
      panels: true,
    });

    const flowerColors = [palette.blossomA, palette.blossomB, palette.blossomC] as const;
    for (const sign of [-1, 1] as const) {
      addArchedWindow(
        context,
        composer,
        createMatrix({ position: [sign * 1.1, 0.36, frontZ - 0.045] }),
        {
          width: 0.58,
          height: 0.6,
          archHeight: 0.24,
          frameColor: palette.trim,
          frameThickness: 0.062,
          glassColor: palette.glass,
          mullionColor: palette.trim,
          planter: true,
          planterColor: palette.trim,
          blossomColors: flowerColors,
        },
      );
    }

    if (config.sideWindowCount >= 1) {
      addArchedWindow(
        context,
        composer,
        createMatrix({ position: [sideX - 0.055, 0.38, 0.1], rotation: [0, Math.PI / 2, 0] }),
        {
          width: 0.72,
          height: 0.6,
          archHeight: 0.26,
          frameColor: palette.trim,
          frameThickness: 0.064,
          glassColor: palette.glass,
          mullionColor: palette.trim,
        },
      );
    }
    if (config.sideWindowCount >= 2) {
      addArchedWindow(
        context,
        composer,
        createMatrix({ position: [-sideX + 0.055, 0.38, 0.1], rotation: [0, -Math.PI / 2, 0] }),
        {
          width: 0.72,
          height: 0.6,
          archHeight: 0.26,
          frameColor: palette.trim,
          frameThickness: 0.064,
          glassColor: palette.glass,
          mullionColor: palette.trim,
        },
      );
    }

    return composer.build('GardenGreenhouse');
  },
});

export function validateGreenhouseConfig(config: Readonly<GardenGreenhouseConfig>): void {
  if (config.width < 2.2 || config.width > 7 || config.depth < 2 || config.depth > 7) {
    throw new RangeError('Garden Greenhouse width and depth are outside supported limits.');
  }
  if (config.wallHeight < 0.8 || config.wallHeight > 3.5) {
    throw new RangeError('Garden Greenhouse wallHeight must be between 0.8 and 3.5 meters.');
  }
  if (config.roofRise < 0.6 || config.roofRise > 4) {
    throw new RangeError('Garden Greenhouse roofRise is outside supported limits.');
  }
  if (!Number.isInteger(config.ribCount) || config.ribCount < 2 || config.ribCount > 18) {
    throw new RangeError('Garden Greenhouse ribCount must be an integer from 2 to 18.');
  }
  if (!(config.ribRadius > 0.015) || config.ribRadius > 0.12) {
    throw new RangeError('Garden Greenhouse ribRadius is outside supported limits.');
  }
  if (config.doorWidth <= 0.4 || config.doorWidth > config.width * 0.45 || config.doorHeight < 0.6) {
    throw new RangeError('Garden Greenhouse door does not fit the facade.');
  }
  if (config.doorHeight > config.wallHeight - 0.1) {
    throw new RangeError('Garden Greenhouse doorHeight must fit below the glass roof.');
  }
  if (!Number.isInteger(config.sideWindowCount) || config.sideWindowCount < 0 || config.sideWindowCount > 2) {
    throw new RangeError('Garden Greenhouse sideWindowCount must be 0, 1, or 2.');
  }
}
