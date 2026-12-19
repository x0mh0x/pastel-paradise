import type { Group } from 'three';
import {
  applyVerticalGradient,
  createMatrix,
  createOrganicBlobGeometry,
} from '../../geometry';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { applyMossOverlay } from './assetUtils';

export type BiomeRockStyle = 'boulder' | 'smooth' | 'mossy' | 'outcrop';

export interface BiomeRockPalette {
  shadow: string;
  base: string;
  light: string;
  moss?: string;
}

export interface BiomeRockConfig {
  style: BiomeRockStyle;
  size: number;
  squash: number;
  mossAmount: number;
  palette: BiomeRockPalette;
}

export const ROCK_PALETTES: Readonly<Record<'alpine' | 'mossy' | 'coastal' | 'meadow', BiomeRockPalette>> =
  Object.freeze({
    alpine: Object.freeze({ shadow: '#756b98', base: '#a99bc4', light: '#e6dcf0' }),
    mossy: Object.freeze({ shadow: '#526a72', base: '#87989a', light: '#c6d1c2', moss: '#5f9d72' }),
    coastal: Object.freeze({ shadow: '#b59a94', base: '#ddc6b4', light: '#fff0dd' }),
    meadow: Object.freeze({ shadow: '#9089a0', base: '#c1b6c8', light: '#efe4ec', moss: '#8ab789' }),
  });

export const rockDefaults: Readonly<BiomeRockConfig> = Object.freeze({
  style: 'boulder',
  size: 0.8,
  squash: 0.68,
  mossAmount: 0,
  palette: ROCK_PALETTES.alpine,
});

export const biomeRockAsset = defineProceduralAsset<BiomeRockConfig>({
  kind: 'biome.natural-rock',
  displayName: 'Biome Rock',
  revision: 1,
  tags: ['biome', 'rock', 'natural', 'procedural'],
  defaultConfig: rockDefaults,
  build(config, context): Group {
    validateBiomeRockConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('rock');
    const material = context.materials.getStandard('biome.rock', {
      color: '#ffffff',
      roughness: config.style === 'smooth' ? 0.72 : 0.88,
      vertexColors: true,
    });
    const style =
      config.style === 'smooth'
        ? { lobes: 5, lobeAmplitude: 0.07, noise: 0.045, widthSegments: 14, heightSegments: 8 }
        : config.style === 'outcrop'
          ? { lobes: 7, lobeAmplitude: 0.24, noise: 0.16, widthSegments: 11, heightSegments: 7 }
          : { lobes: 6, lobeAmplitude: config.style === 'mossy' ? 0.18 : 0.15, noise: 0.12, widthSegments: 11, heightSegments: 7 };

    const main = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: style.widthSegments,
      heightSegments: style.heightSegments,
      lobes: style.lobes,
      lobeAmplitude: style.lobeAmplitude,
      verticalSquash: config.squash,
      noiseAmplitude: style.noise,
      seed: random.integer(1, 100_000),
    });
    applyVerticalGradient(main, [
      { offset: 0, color: config.palette.shadow },
      { offset: 0.52, color: config.palette.base },
      { offset: 1, color: config.palette.light },
    ]);
    if (config.mossAmount > 0 && config.palette.moss) {
      applyMossOverlay(main, config.palette.moss, config.mossAmount, random.integer(1, 999));
    }
    const size = config.size;
    composer.add(
      main,
      material,
      createMatrix({
        position: [0, size * config.squash * 0.76, 0],
        rotation: [random.range(-0.06, 0.06), random.range(0, Math.PI * 2), random.range(-0.06, 0.06)],
        scale: [size * 1.06, size, size * 0.94],
      }),
    );

    if (config.style !== 'smooth') {
      const shardCount = config.style === 'outcrop' ? 3 : 2;
      for (let index = 0; index < shardCount; index += 1) {
        const shard = createOrganicBlobGeometry({
          radius: 1,
          widthSegments: 9,
          heightSegments: 6,
          lobes: 5,
          lobeAmplitude: 0.2,
          verticalSquash: config.squash * random.range(0.72, 0.9),
          noiseAmplitude: 0.13,
          seed: random.integer(1, 100_000),
        });
        applyVerticalGradient(shard, [
          { offset: 0, color: config.palette.shadow },
          { offset: 0.56, color: config.palette.base },
          { offset: 1, color: config.palette.light },
        ]);
        if (config.mossAmount > 0 && config.palette.moss) {
          applyMossOverlay(shard, config.palette.moss, config.mossAmount * 0.8, index + 17);
        }
        const angle = index * 2.2 + random.range(-0.3, 0.3);
        const shardSize = size * random.range(0.3, 0.48);
        composer.add(
          shard,
          material,
          createMatrix({
            position: [
              Math.cos(angle) * size * random.range(0.62, 0.9),
              shardSize * config.squash * 0.62,
              Math.sin(angle) * size * random.range(0.62, 0.9),
            ],
            rotation: [random.range(-0.3, 0.3), random.range(0, Math.PI * 2), random.range(-0.3, 0.3)],
            scale: [shardSize, shardSize * random.range(0.85, 1.15), shardSize],
          }),
        );
      }
    }
    return composer.build('BiomeRock');
  },
});

export function validateBiomeRockConfig(config: Readonly<BiomeRockConfig>): void {
  if (config.size < 0.16 || config.size > 3.2) {
    throw new RangeError('Biome rock size must be between 0.16 and 3.2 meters.');
  }
  if (config.squash < 0.3 || config.squash > 1.2) {
    throw new RangeError('Biome rock squash must be between 0.3 and 1.2.');
  }
  if (config.mossAmount < 0 || config.mossAmount > 1) {
    throw new RangeError('Biome rock mossAmount must be between 0 and 1.');
  }
}
