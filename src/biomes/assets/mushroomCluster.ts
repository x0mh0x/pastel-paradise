import type { Group } from 'three';
import {
  applyVerticalGradient,
  createLatheGeometry,
  createMatrix,
  createOrganicBlobGeometry,
} from '../../geometry';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { applySolidVertexColor } from './assetUtils';

export interface MushroomPalette {
  stemShadow: string;
  stem: string;
  stemLight: string;
  capShadow: string;
  cap: string;
  capLight: string;
  spot: string;
  emissive?: string;
}

export interface MushroomClusterConfig {
  count: number;
  height: number;
  capRadius: number;
  spread: number;
  palette: MushroomPalette;
  emissiveIntensity: number;
}

export const MUSHROOM_PALETTES: Readonly<Record<'coral' | 'honey' | 'moon', MushroomPalette>> = Object.freeze({
  coral: Object.freeze({
    stemShadow: '#c89b8f',
    stem: '#f2d3bb',
    stemLight: '#fff1dc',
    capShadow: '#cf617e',
    cap: '#ff8ea8',
    capLight: '#ffd0da',
    spot: '#fff4df',
  }),
  honey: Object.freeze({
    stemShadow: '#b99071',
    stem: '#ecd0a4',
    stemLight: '#fff1cf',
    capShadow: '#bf7a45',
    cap: '#f2b361',
    capLight: '#ffe0a3',
    spot: '#fff8df',
  }),
  moon: Object.freeze({
    stemShadow: '#8d80b6',
    stem: '#cfc5ec',
    stemLight: '#f4efff',
    capShadow: '#7569bd',
    cap: '#a99bea',
    capLight: '#e7dcff',
    spot: '#fff6c9',
    emissive: '#9f8aff',
  }),
});

export const mushroomClusterDefaults: Readonly<MushroomClusterConfig> = Object.freeze({
  count: 3,
  height: 0.34,
  capRadius: 0.2,
  spread: 0.42,
  palette: MUSHROOM_PALETTES.coral,
  emissiveIntensity: 0,
});

export const mushroomClusterAsset = defineProceduralAsset<MushroomClusterConfig>({
  kind: 'biome.mushroom-cluster',
  displayName: 'Mushroom Cluster',
  revision: 1,
  tags: ['biome', 'mushroom', 'forest', 'procedural'],
  defaultConfig: mushroomClusterDefaults,
  build(config, context): Group {
    validateMushroomClusterConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('mushrooms');
    const stemMaterial = context.materials.getStandard('biome.mushroom.stem', {
      color: '#ffffff',
      roughness: 0.68,
      vertexColors: true,
    });
    const capMaterial = context.materials.getStandard(`biome.mushroom.cap:${config.palette.cap}`, {
      color: '#ffffff',
      roughness: 0.48,
      vertexColors: true,
      emissive: config.palette.emissive ?? '#000000',
      emissiveIntensity: config.emissiveIntensity,
    });

    for (let index = 0; index < config.count; index += 1) {
      const angle = index * 2.399963 + random.range(-0.35, 0.35);
      const distance = index === 0 ? 0 : config.spread * random.range(0.35, 0.82);
      const baseX = Math.cos(angle) * distance;
      const baseZ = Math.sin(angle) * distance;
      const scale = index === 0 ? 1 : random.range(0.56, 0.88);
      const height = config.height * scale;
      const radius = config.capRadius * scale;
      const leanX = random.range(-0.08, 0.08) * height;
      const leanZ = random.range(-0.08, 0.08) * height;

      const stem = createLatheGeometry(
        [
          [0, 0],
          [radius * 0.28, 0],
          [radius * 0.34, height * 0.1],
          [radius * 0.24, height * 0.38],
          [radius * 0.22, height * 0.67],
          [radius * 0.3, height * 0.74],
          [0, height * 0.74],
        ],
        { segments: 9 },
      );
      applyVerticalGradient(stem, [
        { offset: 0, color: config.palette.stemShadow },
        { offset: 0.5, color: config.palette.stem },
        { offset: 1, color: config.palette.stemLight },
      ]);
      composer.add(
        stem,
        stemMaterial,
        createMatrix({ position: [baseX, 0, baseZ], rotation: [leanZ, random.range(0, Math.PI * 2), -leanX] }),
      );

      const cap = createLatheGeometry(
        [
          [0, height * 0.69],
          [radius * 0.46, height * 0.7],
          [radius * 0.9, height * 0.75],
          [radius, height * 0.82],
          [radius * 0.9, height * 0.92],
          [radius * 0.56, height * 1.0],
          [0, height * 1.03],
        ],
        { segments: 12 },
      );
      applyVerticalGradient(cap, [
        { offset: 0, color: config.palette.capShadow },
        { offset: 0.48, color: config.palette.cap },
        { offset: 1, color: config.palette.capLight },
      ]);
      composer.add(
        cap,
        capMaterial,
        createMatrix({
          position: [baseX + leanX * 0.8, 0, baseZ + leanZ * 0.8],
          rotation: [leanZ * 0.6, random.range(0, Math.PI * 2), -leanX * 0.6],
        }),
      );

      const spotCount = index === 0 ? 4 : 3;
      const spot = createOrganicBlobGeometry({
        radius: 1,
        widthSegments: 6,
        heightSegments: 4,
        lobes: 4,
        lobeAmplitude: 0.12,
        verticalSquash: 0.28,
        noiseAmplitude: 0.03,
        seed: 11 + index,
      });
      applySolidVertexColor(spot, config.palette.spot);
      for (let spotIndex = 0; spotIndex < spotCount; spotIndex += 1) {
        const spotAngle = spotIndex * 2.3 + index * 0.7;
        const spotDistance = radius * (0.28 + (spotIndex % 2) * 0.24);
        const spotRadius = radius * random.range(0.11, 0.17);
        composer.add(
          spot,
          capMaterial,
          createMatrix({
            position: [
              baseX + leanX * 0.8 + Math.cos(spotAngle) * spotDistance,
              height * (0.93 + (spotIndex % 2) * 0.035),
              baseZ + leanZ * 0.8 + Math.sin(spotAngle) * spotDistance,
            ],
            rotation: [0, spotAngle, 0],
            scale: [spotRadius, spotRadius, spotRadius],
          }),
        );
      }
    }
    return composer.build('MushroomCluster');
  },
});

export function validateMushroomClusterConfig(config: Readonly<MushroomClusterConfig>): void {
  if (!Number.isInteger(config.count) || config.count < 1 || config.count > 7) {
    throw new RangeError('Mushroom cluster count must be an integer from 1 to 7.');
  }
  if (config.height < 0.12 || config.height > 1.1) {
    throw new RangeError('Mushroom height must be between 0.12 and 1.1 meters.');
  }
  if (config.capRadius < 0.08 || config.capRadius > 0.6) {
    throw new RangeError('Mushroom capRadius must be between 0.08 and 0.6 meters.');
  }
  if (config.spread < 0.05 || config.spread > 1.4) {
    throw new RangeError('Mushroom cluster spread must be between 0.05 and 1.4 meters.');
  }
  if (config.emissiveIntensity < 0 || config.emissiveIntensity > 1.5) {
    throw new RangeError('Mushroom emissiveIntensity must be between 0 and 1.5.');
  }
}
