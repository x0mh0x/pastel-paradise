import type { Group } from 'three';
import {
  applyVerticalGradient,
  createBellRoofGeometry,
  createLatheGeometry,
  createMatrix,
  createOrganicBlobGeometry,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';

export interface ShelterPalette {
  platform: string;
  platformTop: string;
  frame: string;
  roof: string;
  roofLight: string;
  roofShadow: string;
  metal: string;
  pomA: string;
  pomB: string;
  pomC: string;
}

export interface GardenShelterConfig {
  radius: number;
  postCount: number;
  postHeight: number;
  roofHeight: number;
  roofFlutes: number;
  platformHeight: number;
  palette: ShelterPalette;
}

export const gardenShelterDefaults: Readonly<GardenShelterConfig> = Object.freeze({
  radius: 1.72,
  postCount: 6,
  postHeight: 2.05,
  roofHeight: 1.08,
  roofFlutes: 10,
  platformHeight: 0.24,
  palette: Object.freeze({
    platform: '#d8d1eb',
    platformTop: '#ffe4cf',
    frame: '#fff6e8',
    roof: '#c7a6f5',
    roofLight: '#f0dcff',
    roofShadow: '#9f7bdb',
    metal: '#f2c96d',
    pomA: '#ff9fc5',
    pomB: '#ffd76f',
    pomC: '#9bdcf2',
  }),
});

export const gardenShelterAsset = defineProceduralAsset<GardenShelterConfig>({
  kind: 'building.garden-shelter',
  displayName: 'Garden Shelter',
  revision: 1,
  tags: ['building', 'shelter', 'gazebo', 'architecture', 'procedural'],
  defaultConfig: gardenShelterDefaults,
  build(config, context): Group {
    validateShelterConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('shelter-architecture');
    const platformMaterial = context.materials.getPreset(`platform:${palette.platform}`, 'ceramic', {
      color: palette.platform,
      roughness: 0.38,
      clearcoat: 0.46,
    });
    const floorMaterial = context.materials.getPreset(`floor:${palette.platformTop}`, 'paintedWood', {
      color: palette.platformTop,
      roughness: 0.55,
      clearcoat: 0.16,
    });
    const frameMaterial = context.materials.getPreset(`trim:${palette.frame}`, 'paintedWood', {
      color: palette.frame,
      roughness: 0.42,
      clearcoat: 0.28,
    });
    const roofMaterial = context.materials.getPreset(`roof-canvas:${palette.roof}`, 'roofCanvas', {
      color: '#ffffff',
      vertexColors: true,
      sheenColor: palette.roofLight,
      sheen: 0.38,
    });
    const metalMaterial = context.materials.getPreset(`metal:${palette.metal}`, 'decorativeMetal', {
      color: palette.metal,
    });

    const R = config.radius;
    const h = config.platformHeight;
    const platform = createLatheGeometry(
      [
        [0, 0],
        [R * 0.84, 0],
        [R * 0.95, h * 0.2],
        [R, h * 0.55],
        [R * 0.97, h * 0.86],
        [R * 0.9, h],
        [R * 0.8, h + 0.02],
        [0, h + 0.02],
      ],
      { segments: 64 },
    );
    composer.add(platform, platformMaterial);

    const topY = h + 0.02;
    const floor = createLatheGeometry(
      [
        [0, 0],
        [R * 0.7, 0],
        [R * 0.745, 0.028],
        [R * 0.725, 0.055],
        [0, 0.055],
      ],
      { segments: 56 },
    );
    composer.add(floor, floorMaterial, createMatrix({ position: [0, topY - 0.012, 0] }));

    const postHeight = config.postHeight;
    const post = createLatheGeometry(
      [
        [0, 0],
        [0.105, 0],
        [0.132, 0.055],
        [0.12, 0.11],
        [0.086, 0.17],
        [0.072, 0.24],
        [0.068, postHeight * 0.55],
        [0.078, postHeight * 0.76],
        [0.096, postHeight * 0.88],
        [0.132, postHeight * 0.94],
        [0.13, postHeight * 0.985],
        [0.085, postHeight],
        [0, postHeight],
      ],
      { segments: 16 },
    );
    const postRadius = R * 0.73;
    const posts = Math.max(4, Math.floor(config.postCount));
    for (let index = 0; index < posts; index += 1) {
      const angle = (index / posts) * Math.PI * 2;
      composer.add(
        post,
        frameMaterial,
        createMatrix({
          position: [Math.cos(angle) * postRadius, topY + 0.035, Math.sin(angle) * postRadius],
          rotation: [0, angle, 0],
        }),
      );
    }

    const roofBaseY = topY + postHeight - 0.05;
    const roofHeight = config.roofHeight * random.range(0.96, 1.04);
    const roof = createBellRoofGeometry({
      radiusX: R,
      radiusZ: R,
      height: roofHeight,
      radialSegments: 64,
      flutes: config.roofFlutes,
      fluteAmplitude: 0.05,
    });
    applyVerticalGradient(roof, [
      { offset: 0, color: palette.roofShadow },
      { offset: 0.4, color: palette.roof },
      { offset: 1, color: palette.roofLight },
    ]);
    composer.add(
      roof,
      roofMaterial,
      createMatrix({ position: [0, roofBaseY, 0], rotation: [0, random.range(0, Math.PI * 2), 0] }),
    );

    const finial = createLatheGeometry(
      [
        [0, 0],
        [0.115, 0.005],
        [0.17, 0.045],
        [0.155, 0.105],
        [0.09, 0.17],
        [0.06, 0.25],
        [0.078, 0.315],
        [0.14, 0.385],
        [0.1, 0.48],
        [0.04, 0.54],
        [0, 0.62],
      ],
      { segments: 24 },
    );
    composer.add(finial, metalMaterial, createMatrix({ position: [0, roofBaseY + roofHeight - 0.07, 0] }));

    const pomGeometry = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: 10,
      heightSegments: 6,
      lobes: 5,
      lobeAmplitude: 0.16,
      noiseAmplitude: 0.04,
      seed: 11,
    });
    const pomColors = [palette.pomA, palette.pomB, palette.pomC] as const;
    const pomCount = posts + 2;
    for (let index = 0; index < pomCount; index += 1) {
      const angle = (index / pomCount) * Math.PI * 2 + 0.2 + random.range(-0.04, 0.04);
      const color = pomColors[index % pomColors.length] ?? palette.pomA;
      const material = context.materials.getPreset(`petal:${color}`, 'petal', { color });
      const radius = R * 0.88;
      const scale = 0.1 + (index % 2) * 0.018 + random.range(-0.004, 0.004);
      composer.add(
        pomGeometry,
        material,
        createMatrix({
          position: [Math.cos(angle) * radius, roofBaseY - 0.11, Math.sin(angle) * radius],
          rotation: [index * 0.35, index * 0.9, 0],
          scale: [scale, scale * 1.08, scale],
        }),
      );
    }

    return composer.build('GardenShelter');
  },
});

export function validateShelterConfig(config: Readonly<GardenShelterConfig>): void {
  if (config.radius < 1.1 || config.radius > 3.2) {
    throw new RangeError('Garden Shelter radius must be between 1.1 and 3.2 meters.');
  }
  if (!Number.isInteger(config.postCount) || config.postCount < 4 || config.postCount > 10) {
    throw new RangeError('Garden Shelter postCount must be an integer from 4 to 10.');
  }
  if (config.postHeight < 1.2 || config.postHeight > 3.5) {
    throw new RangeError('Garden Shelter postHeight must be between 1.2 and 3.5 meters.');
  }
  if (config.roofHeight < 0.5 || config.roofHeight > 2.5) {
    throw new RangeError('Garden Shelter roofHeight must be between 0.5 and 2.5 meters.');
  }
  if (!Number.isInteger(config.roofFlutes) || config.roofFlutes < 0 || config.roofFlutes > 32) {
    throw new RangeError('Garden Shelter roofFlutes must be an integer from 0 to 32.');
  }
  if (config.platformHeight < 0.08 || config.platformHeight > 0.8) {
    throw new RangeError('Garden Shelter platformHeight must be between 0.08 and 0.8 meters.');
  }
}
