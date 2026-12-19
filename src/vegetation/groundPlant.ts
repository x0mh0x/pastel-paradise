import type { Group } from 'three';
import { createBotanicalSurfaceGeometry, createMatrix, multiplyMatrices } from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';

export type GroundPlantStyle = 'grass' | 'fern';

export interface GroundPlantPalette {
  base: string;
  tip: string;
  rim: string;
}

export interface GroundPlantConfig {
  style: GroundPlantStyle;
  height: number;
  radius: number;
  bladeCount: number;
  palette: GroundPlantPalette;
}

export const GROUND_PLANT_PALETTES: Readonly<Record<'grass' | 'fern' | 'bluefern', GroundPlantPalette>> =
  Object.freeze({
    grass: Object.freeze({ base: '#3f9b74', tip: '#a8e6a0', rim: '#e3f8b8' }),
    fern: Object.freeze({ base: '#3b927c', tip: '#8dd9a8', rim: '#d5f5c4' }),
    bluefern: Object.freeze({ base: '#4b8ea3', tip: '#8ddbd2', rim: '#d9fbf0' }),
  });

export const groundPlantDefaults: Readonly<GroundPlantConfig> = Object.freeze({
  style: 'grass',
  height: 0.46,
  radius: 0.42,
  bladeCount: 15,
  palette: GROUND_PLANT_PALETTES.grass,
});

export const groundPlantAsset = defineProceduralAsset<GroundPlantConfig>({
  kind: 'vegetation.ground-plant',
  displayName: 'Ground Plant',
  revision: 1,
  tags: ['vegetation', 'ground-plant', 'grass', 'fern', 'organic', 'procedural'],
  defaultConfig: groundPlantDefaults,
  build(config, context): Group {
    validateGroundPlantConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('ground-plant');
    const material = context.materials.getPreset(`ground-leaf:${palette.tip}`, 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.54,
      clearcoat: 0.12,
      sheen: 0.3,
      sheenColor: palette.rim,
    });

    if (config.style === 'fern') {
      const frond = createBotanicalSurfaceGeometry({
        length: config.radius * 1.16,
        halfWidth: config.radius * 0.2,
        arch: config.height * 0.62,
        tipLift: -config.height * 0.22,
        cup: 0.46,
        baseWidth: 0.045,
        profilePower: 0.78,
        ruffleFrequency: 8,
        ruffleAmount: 0.23,
        uSegments: 22,
        vSegments: 10,
        colors: { base: palette.base, tip: palette.tip, rim: palette.rim },
      });
      const count = Math.max(3, Math.floor(config.bladeCount));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.13, 0.13);
        const scale = random.range(0.8, 1.08);
        composer.add(
          frond,
          material,
          multiplyMatrices(
            createMatrix({ position: [0, 0.018, 0] }),
            { rotation: [0, angle, 0] },
            { scale: [random.range(0.88, 1.08) * scale, scale, scale] },
          ),
        );
      }
    } else {
      const blade = createBotanicalSurfaceGeometry({
        length: config.height,
        halfWidth: config.radius * 0.145,
        arch: config.height * 0.14,
        tipLift: -config.height * 0.08,
        cup: 0.36,
        baseWidth: 0.13,
        profilePower: 0.86,
        uSegments: 10,
        vSegments: 4,
        colors: { base: palette.base, tip: palette.tip, rim: palette.rim },
      });
      const count = Math.max(3, Math.floor(config.bladeCount));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.26, 0.26);
        const tilt = random.range(0.96, 1.34);
        const lengthScale = random.range(0.62, 1.08);
        const widthScale = random.range(0.72, 1.18);
        const offset = random.range(0, config.radius * 0.2);
        composer.add(
          blade,
          material,
          multiplyMatrices(
            createMatrix({ position: [Math.cos(angle) * offset, 0, Math.sin(angle) * offset] }),
            { rotation: [0, angle, 0] },
            { rotation: [-tilt, 0, 0] },
            { scale: [widthScale, 1, lengthScale] },
          ),
        );
      }
    }

    return composer.build(config.style === 'fern' ? 'FernRosette' : 'GrassTuft');
  },
});

export function validateGroundPlantConfig(config: Readonly<GroundPlantConfig>): void {
  if (config.height < 0.12 || config.height > 1.5) {
    throw new RangeError('Ground plant height must be between 0.12 and 1.5 meters.');
  }
  if (config.radius < 0.1 || config.radius > 1.2) {
    throw new RangeError('Ground plant radius must be between 0.1 and 1.2 meters.');
  }
  if (!Number.isInteger(config.bladeCount) || config.bladeCount < 3 || config.bladeCount > 32) {
    throw new RangeError('Ground plant bladeCount must be an integer from 3 to 32.');
  }
}
