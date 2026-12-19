import type { Group } from 'three';
import {
  applyVerticalGradient,
  createMatrix,
  createOrganicBlobGeometry,
} from '../../geometry';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';

export interface CoralFormationPalette {
  shadow: string;
  base: string;
  light: string;
  tip: string;
}

export interface CoralFormationConfig {
  height: number;
  spread: number;
  fingers: number;
  palette: CoralFormationPalette;
}

export const CORAL_PALETTES: Readonly<Record<'peach' | 'rose' | 'lilac', CoralFormationPalette>> =
  Object.freeze({
    peach: Object.freeze({ shadow: '#cf7e78', base: '#ffad93', light: '#ffd2b4', tip: '#fff0d8' }),
    rose: Object.freeze({ shadow: '#c86791', base: '#f692b8', light: '#ffc3d8', tip: '#ffe8ef' }),
    lilac: Object.freeze({ shadow: '#8b79bd', base: '#b69bea', light: '#ddc8ff', tip: '#f8edff' }),
  });

export const coralFormationDefaults: Readonly<CoralFormationConfig> = Object.freeze({
  height: 0.72,
  spread: 0.66,
  fingers: 6,
  palette: CORAL_PALETTES.peach,
});

export const coralFormationAsset = defineProceduralAsset<CoralFormationConfig>({
  kind: 'biome.coral-formation',
  displayName: 'Coral Formation',
  revision: 1,
  tags: ['biome', 'coral', 'coast', 'procedural'],
  defaultConfig: coralFormationDefaults,
  build(config, context): Group {
    validateCoralFormationConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('coral');
    const material = context.materials.getStandard(`biome.coral:${config.palette.base}`, {
      color: '#ffffff',
      roughness: 0.62,
      vertexColors: true,
    });
    const gradient = [
      { offset: 0, color: config.palette.shadow },
      { offset: 0.38, color: config.palette.base },
      { offset: 0.74, color: config.palette.light },
      { offset: 1, color: config.palette.tip },
    ] as const;

    const base = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: 11,
      heightSegments: 6,
      lobes: 7,
      lobeAmplitude: 0.16,
      verticalSquash: 0.48,
      noiseAmplitude: 0.09,
      seed: random.integer(1, 100_000),
    });
    applyVerticalGradient(base, gradient);
    composer.add(
      base,
      material,
      createMatrix({
        position: [0, config.height * 0.16, 0],
        rotation: [0, random.range(0, Math.PI * 2), 0],
        scale: [config.spread * 0.7, config.height * 0.3, config.spread * 0.62],
      }),
    );

    for (let index = 0; index < config.fingers; index += 1) {
      const finger = createOrganicBlobGeometry({
        radius: 1,
        widthSegments: 8,
        heightSegments: 5,
        lobes: 5,
        lobeAmplitude: 0.22,
        verticalSquash: 1.55,
        noiseAmplitude: 0.12,
        seed: random.integer(1, 100_000),
      });
      applyVerticalGradient(finger, gradient);
      const angle = (index / config.fingers) * Math.PI * 2 + random.range(-0.28, 0.28);
      const radial = config.spread * random.range(0.2, 0.42);
      const fingerHeight = config.height * random.range(0.34, 0.62);
      const fingerWidth = config.spread * random.range(0.13, 0.21);
      composer.add(
        finger,
        material,
        createMatrix({
          position: [
            Math.cos(angle) * radial,
            fingerHeight * 0.74 + config.height * 0.08,
            Math.sin(angle) * radial,
          ],
          rotation: [
            random.range(-0.28, 0.28),
            random.range(0, Math.PI * 2),
            random.range(-0.28, 0.28),
          ],
          scale: [fingerWidth, fingerHeight, fingerWidth],
        }),
      );
    }
    return composer.build('CoralFormation');
  },
});

export function validateCoralFormationConfig(config: Readonly<CoralFormationConfig>): void {
  if (config.height < 0.22 || config.height > 2.1) {
    throw new RangeError('Coral formation height must be between 0.22 and 2.1 meters.');
  }
  if (config.spread < 0.2 || config.spread > 2.2) {
    throw new RangeError('Coral formation spread must be between 0.2 and 2.2 meters.');
  }
  if (!Number.isInteger(config.fingers) || config.fingers < 3 || config.fingers > 11) {
    throw new RangeError('Coral formation fingers must be an integer from 3 to 11.');
  }
}
