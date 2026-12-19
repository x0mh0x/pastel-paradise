import { DoubleSide, type Group } from 'three';
import {
  applyVerticalGradient,
  createBotanicalSurfaceGeometry,
  createLatheGeometry,
  createMatrix,
  multiplyMatrices,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';

export type DecorativeFoliageStyle = 'ribbon-palm' | 'hosta';

export interface FoliagePalette {
  potShadow: string;
  pot: string;
  potLight: string;
  soil: string;
  leafShadow: string;
  leaf: string;
  leafLight: string;
}

export interface DecorativeFoliageConfig {
  style: DecorativeFoliageStyle;
  potRadius: number;
  potHeight: number;
  frondCount: number;
  height: number;
  leafWidth: number;
  palette: FoliagePalette;
}

export const FOLIAGE_PALETTES: Readonly<Record<'roseMint' | 'skyBlue' | 'apricot', FoliagePalette>> = Object.freeze({
  roseMint: Object.freeze({
    potShadow: '#d69ab5',
    pot: '#f2c9d8',
    potLight: '#ffe6ef',
    soil: '#8a6b6a',
    leafShadow: '#2f8f7b',
    leaf: '#69c9a1',
    leafLight: '#d8f7c8',
  }),
  skyBlue: Object.freeze({
    potShadow: '#9eaee0',
    pot: '#c7d4ff',
    potLight: '#edf2ff',
    soil: '#82707c',
    leafShadow: '#32859a',
    leaf: '#69c4d0',
    leafLight: '#d6f8ed',
  }),
  apricot: Object.freeze({
    potShadow: '#d99f88',
    pot: '#ffd0b5',
    potLight: '#fff0df',
    soil: '#8b6b63',
    leafShadow: '#4d9970',
    leaf: '#8dd494',
    leafLight: '#e5f7bd',
  }),
});

export const decorativeFoliageDefaults: Readonly<DecorativeFoliageConfig> = Object.freeze({
  style: 'ribbon-palm',
  potRadius: 0.42,
  potHeight: 0.5,
  frondCount: 9,
  height: 1.02,
  leafWidth: 0.125,
  palette: FOLIAGE_PALETTES.roseMint,
});

export const decorativeFoliageAsset = defineProceduralAsset<DecorativeFoliageConfig>({
  kind: 'vegetation.decorative-foliage',
  displayName: 'Decorative Foliage',
  revision: 1,
  tags: ['vegetation', 'decorative-foliage', 'potted-plant', 'organic', 'procedural'],
  defaultConfig: decorativeFoliageDefaults,
  build(config, context): Group {
    validateDecorativeFoliageConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('decorative-foliage');
    const potMaterial = context.materials.getPreset(`pot:${palette.pot}`, 'ceramic', {
      color: '#ffffff',
      vertexColors: true,
      side: DoubleSide,
      roughness: 0.3,
      clearcoat: 0.58,
    });
    const soilMaterial = context.materials.getPreset(`soil:${palette.soil}`, 'soil', { color: palette.soil });
    const leafMaterial = context.materials.getPreset(`foliage:${palette.leaf}`, 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.49,
      clearcoat: 0.17,
      sheen: 0.34,
      sheenColor: palette.leafLight,
    });

    const R = config.potRadius;
    const h = config.potHeight;
    const pot = createLatheGeometry(
      [
        [0, 0],
        [R * 0.62, 0],
        [R * 0.74, h * 0.03],
        [R * 0.82, h * 0.12],
        [R * 0.98, h * 0.58],
        [R * 1.08, h * 0.84],
        [R * 1.16, h * 0.9],
        [R * 1.17, h * 0.98],
        [R * 1.08, h],
        [R * 0.98, h * 1.01],
        [R * 0.94, h * 0.94],
        [R * 0.88, h * 0.86],
        [0, h * 0.86],
      ],
      { segments: 40 },
    );
    applyVerticalGradient(pot, [
      { offset: 0, color: palette.potShadow },
      { offset: 0.52, color: palette.pot },
      { offset: 1, color: palette.potLight },
    ]);
    composer.add(pot, potMaterial);

    const soil = createLatheGeometry(
      [
        [0, 0],
        [R * 0.88, 0],
        [R * 0.91, h * 0.02],
        [R * 0.86, h * 0.035],
        [0, h * 0.04],
      ],
      { segments: 32 },
    );
    composer.add(soil, soilMaterial, createMatrix({ position: [0, h * 0.875, 0] }));

    const rootY = h * 0.92;
    if (config.style === 'hosta') {
      const leaf = createBotanicalSurfaceGeometry({
        length: config.height,
        halfWidth: config.leafWidth,
        arch: config.height * 0.52,
        tipLift: -config.height * 0.06,
        cup: 0.56,
        baseWidth: 0.08,
        profilePower: 0.62,
        ruffleFrequency: 7,
        ruffleAmount: 0.16,
        uSegments: 20,
        vSegments: 12,
        colors: { base: palette.leafShadow, tip: palette.leaf, rim: palette.leafLight },
      });
      const count = Math.max(5, Math.floor(config.frondCount));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.08, 0.08);
        const scale = random.range(0.84, 1.08);
        composer.add(
          leaf,
          leafMaterial,
          multiplyMatrices(
            createMatrix({ position: [0, rootY, 0] }),
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.08, 0.2), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      const innerCount = Math.max(3, Math.round(count * 0.45));
      for (let index = 0; index < innerCount; index += 1) {
        const angle = ((index + 0.5) / innerCount) * Math.PI * 2;
        const scale = random.range(0.56, 0.72);
        composer.add(
          leaf,
          leafMaterial,
          multiplyMatrices(
            createMatrix({ position: [0, rootY + 0.025, 0] }),
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.28, 0.42), 0, 0] },
            { scale: [scale * 0.9, scale, scale] },
          ),
        );
      }
    } else {
      const frond = createBotanicalSurfaceGeometry({
        length: config.height * 1.08,
        halfWidth: config.leafWidth,
        arch: config.height * 0.62,
        tipLift: -config.height * 0.09,
        cup: 0.4,
        baseWidth: 0.09,
        profilePower: 0.76,
        ruffleFrequency: 3,
        ruffleAmount: 0.035,
        uSegments: 22,
        vSegments: 8,
        colors: { base: palette.leafShadow, tip: palette.leaf, rim: palette.leafLight },
      });
      const count = Math.max(5, Math.floor(config.frondCount));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.1, 0.1);
        const scale = random.range(0.86, 1.08);
        composer.add(
          frond,
          leafMaterial,
          multiplyMatrices(
            createMatrix({ position: [0, rootY, 0] }),
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.12, 0.3), 0, random.range(-0.08, 0.08)] },
            { scale: [random.range(0.9, 1.12) * scale, scale, scale] },
          ),
        );
      }
      const innerCount = Math.max(4, Math.round(count * 0.6));
      for (let index = 0; index < innerCount; index += 1) {
        const angle = ((index + 0.5) / innerCount) * Math.PI * 2 + random.range(-0.08, 0.08);
        const scale = random.range(0.58, 0.76);
        composer.add(
          frond,
          leafMaterial,
          multiplyMatrices(
            createMatrix({ position: [0, rootY + 0.03, 0] }),
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.38, 0.55), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
    }

    return composer.build('DecorativeFoliage');
  },
});

export function validateDecorativeFoliageConfig(config: Readonly<DecorativeFoliageConfig>): void {
  if (config.potRadius < 0.18 || config.potRadius > 1) {
    throw new RangeError('Decorative foliage potRadius must be between 0.18 and 1 meter.');
  }
  if (config.potHeight < 0.2 || config.potHeight > 1.4) {
    throw new RangeError('Decorative foliage potHeight must be between 0.2 and 1.4 meters.');
  }
  if (!Number.isInteger(config.frondCount) || config.frondCount < 5 || config.frondCount > 20) {
    throw new RangeError('Decorative foliage frondCount must be an integer from 5 to 20.');
  }
  if (config.height < 0.35 || config.height > 3) {
    throw new RangeError('Decorative foliage height must be between 0.35 and 3 meters.');
  }
  if (config.leafWidth < 0.04 || config.leafWidth > 0.6) {
    throw new RangeError('Decorative foliage leafWidth must be between 0.04 and 0.6 meters.');
  }
}
