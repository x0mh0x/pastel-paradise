import { CatmullRomCurve3, Vector3, type Group } from 'three';
import {
  createBotanicalSurfaceGeometry,
  createBranchGeometry,
  createLatheGeometry,
  createMatrix,
  multiplyMatrices,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';

export type FlowerStyle = 'daisy' | 'tulip' | 'pom';

export interface FlowerPalette {
  stem: string;
  leafShadow: string;
  leaf: string;
  leafLight: string;
  petalBase: string;
  petalTip: string;
  petalRim: string;
  center: string;
}

export interface FlowerConfig {
  style: FlowerStyle;
  height: number;
  stemRadius: number;
  bloomRadius: number;
  petalCount: number;
  leafCount: number;
  palette: FlowerPalette;
}

export const FLOWER_PALETTES: Readonly<Record<'rose' | 'lavender' | 'butter' | 'coral' | 'cloud', FlowerPalette>> =
  Object.freeze({
    rose: Object.freeze({
      stem: '#69b894',
      leafShadow: '#4a9f82',
      leaf: '#78cca0',
      leafLight: '#c6f4d5',
      petalBase: '#fff2f7',
      petalTip: '#ff8fbd',
      petalRim: '#ffd2e3',
      center: '#f2c35f',
    }),
    lavender: Object.freeze({
      stem: '#73b59d',
      leafShadow: '#4d9f88',
      leaf: '#7fc9a8',
      leafLight: '#d1f4de',
      petalBase: '#fbf1ff',
      petalTip: '#b58cff',
      petalRim: '#e7d2ff',
      center: '#ffd76f',
    }),
    butter: Object.freeze({
      stem: '#76b78e',
      leafShadow: '#549f7e',
      leaf: '#86cda1',
      leafLight: '#d5f5d7',
      petalBase: '#fffbe8',
      petalTip: '#ffd05e',
      petalRim: '#fff0ad',
      center: '#e8a94d',
    }),
    coral: Object.freeze({
      stem: '#6cb69b',
      leafShadow: '#4c9d86',
      leaf: '#7ac9a6',
      leafLight: '#caf2db',
      petalBase: '#fff3eb',
      petalTip: '#ff987f',
      petalRim: '#ffd2bd',
      center: '#ffd76f',
    }),
    cloud: Object.freeze({
      stem: '#70b59d',
      leafShadow: '#4f9e8a',
      leaf: '#82caad',
      leafLight: '#d2f3e3',
      petalBase: '#ffffff',
      petalTip: '#e8e2ff',
      petalRim: '#ffffff',
      center: '#ffd76f',
    }),
  });

export const flowerDefaults: Readonly<FlowerConfig> = Object.freeze({
  style: 'daisy',
  height: 0.72,
  stemRadius: 0.026,
  bloomRadius: 0.34,
  petalCount: 10,
  leafCount: 3,
  palette: FLOWER_PALETTES.rose,
});

export const flowerAsset = defineProceduralAsset<FlowerConfig>({
  kind: 'vegetation.flower',
  displayName: 'Garden Flower',
  revision: 1,
  tags: ['vegetation', 'flower', 'blossom', 'organic', 'procedural'],
  defaultConfig: flowerDefaults,
  build(config, context): Group {
    validateFlowerConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('flower-structure');
    const stemMaterial = context.materials.getPreset(`stem:${palette.stem}`, 'plantSurface', {
      color: palette.stem,
      roughness: 0.55,
      clearcoat: 0.12,
    });
    const leafMaterial = context.materials.getPreset(`leaf-surface:${palette.leaf}`, 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.5,
      clearcoat: 0.16,
      sheenColor: palette.leafLight,
    });
    const petalMaterial = context.materials.getPreset(`petal-surface:${palette.petalTip}`, 'petal', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.39,
      clearcoat: 0.24,
      sheenColor: palette.petalRim,
      sheen: 0.62,
    });
    const centerMaterial = context.materials.getPreset(`metal:${palette.center}`, 'decorativeMetal', {
      color: palette.center,
      roughness: 0.3,
    });

    const leanX = random.range(-0.12, 0.12) * config.height;
    const leanZ = random.range(-0.1, 0.1) * config.height;
    const curve = new CatmullRomCurve3(
      [
        new Vector3(0, 0, 0),
        new Vector3(leanX * 0.16, config.height * 0.34, leanZ * 0.16),
        new Vector3(leanX * 0.56, config.height * 0.69, leanZ * 0.56),
        new Vector3(leanX, config.height, leanZ),
      ],
      false,
      'centripetal',
    );
    const stemPath = curve.getPoints(5);
    const stemGeometry = createBranchGeometry(
      {
        points: stemPath,
        radiusStart: config.stemRadius,
        radiusEnd: config.stemRadius * 0.72,
        depth: 0,
      },
      { tubularSegments: 10, radialSegments: 6, bulge: 0.05 },
    );
    composer.add(stemGeometry, stemMaterial);

    const leafGeometry = createBotanicalSurfaceGeometry({
      length: config.height * 0.36,
      halfWidth: config.height * 0.105,
      arch: config.height * 0.11,
      tipLift: config.height * 0.04,
      cup: 0.48,
      baseWidth: 0.035,
      profilePower: 0.82,
      uSegments: 14,
      vSegments: 8,
      colors: { base: palette.leafShadow, tip: palette.leaf, rim: palette.leafLight },
    });
    const leafCount = Math.max(0, Math.floor(config.leafCount));
    for (let index = 0; index < leafCount; index += 1) {
      const t = 0.18 + (index / Math.max(1, leafCount)) * 0.42 + random.range(-0.02, 0.02);
      const point = curve.getPointAt(Math.min(0.72, Math.max(0.08, t)));
      const angle = index * 2.399963 + random.range(-0.28, 0.28) + (index % 2 === 0 ? 0 : Math.PI * 0.75);
      const scale = random.range(0.82, 1.08);
      composer.add(
        leafGeometry,
        leafMaterial,
        multiplyMatrices(
          createMatrix({ position: [point.x, point.y, point.z] }),
          { rotation: [0, angle, 0] },
          { rotation: [-random.range(0.12, 0.3), 0, random.range(-0.12, 0.12)] },
          { scale: [scale, scale, scale] },
        ),
      );
    }

    const tip = curve.getPointAt(1);
    const spin = random.range(0, Math.PI * 2);
    const headTilt = config.style === 'tulip' ? 0.04 : 0.18;
    const headMatrix = multiplyMatrices(
      createMatrix({ position: [tip.x, tip.y, tip.z] }),
      { rotation: [headTilt, spin, 0] },
    );

    if (config.style === 'tulip') {
      const outerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius * 1.12,
        halfWidth: config.bloomRadius * 0.48,
        arch: config.bloomRadius * 0.32,
        tipLift: config.bloomRadius * 0.2,
        cup: 0.9,
        baseWidth: 0.18,
        profilePower: 0.66,
        uSegments: 16,
        vSegments: 10,
        colors: { base: palette.petalBase, tip: palette.petalTip, rim: palette.petalRim },
      });
      const outerCount = Math.max(4, Math.min(8, Math.round(config.petalCount * 0.6)));
      const tilt = 1.02;
      for (let index = 0; index < outerCount; index += 1) {
        const angle = (index / outerCount) * Math.PI * 2 + random.range(-0.04, 0.04);
        const scale = random.range(0.95, 1.04);
        composer.add(
          outerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-tilt, 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      const innerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius * 0.95,
        halfWidth: config.bloomRadius * 0.42,
        arch: config.bloomRadius * 0.24,
        tipLift: config.bloomRadius * 0.12,
        cup: 0.78,
        baseWidth: 0.2,
        profilePower: 0.62,
        uSegments: 14,
        vSegments: 8,
        colors: { base: palette.petalRim, tip: palette.petalTip, rim: palette.petalBase },
      });
      const innerCount = 3;
      for (let index = 0; index < innerCount; index += 1) {
        const angle = (index / innerCount) * Math.PI * 2 + 0.5;
        composer.add(
          innerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-1.24, 0, 0] },
          ),
        );
      }
    } else if (config.style === 'pom') {
      const outerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius,
        halfWidth: config.bloomRadius * 0.34,
        arch: config.bloomRadius * 0.2,
        tipLift: config.bloomRadius * 0.06,
        cup: 0.58,
        baseWidth: 0.12,
        profilePower: 0.68,
        uSegments: 14,
        vSegments: 8,
        colors: { base: palette.petalBase, tip: palette.petalTip, rim: palette.petalRim },
      });
      const count = Math.max(8, Math.round(config.petalCount * 1.15));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.035, 0.035);
        const scale = random.range(0.9, 1.06);
        composer.add(
          outerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.06, 0.2), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      const innerCount = Math.max(6, Math.round(count * 0.7));
      const innerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius * 0.72,
        halfWidth: config.bloomRadius * 0.32,
        arch: config.bloomRadius * 0.2,
        tipLift: config.bloomRadius * 0.05,
        cup: 0.62,
        baseWidth: 0.14,
        profilePower: 0.7,
        uSegments: 12,
        vSegments: 8,
        colors: { base: palette.petalRim, tip: palette.petalTip, rim: palette.petalBase },
      });
      for (let index = 0; index < innerCount; index += 1) {
        const angle = ((index + 0.5) / innerCount) * Math.PI * 2;
        composer.add(
          innerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.48, 0.7), 0, 0] },
          ),
        );
      }
    } else {
      const outerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius,
        halfWidth: config.bloomRadius * 0.27,
        arch: config.bloomRadius * 0.13,
        tipLift: config.bloomRadius * 0.04,
        cup: 0.5,
        baseWidth: 0.1,
        profilePower: 0.7,
        uSegments: 14,
        vSegments: 8,
        colors: { base: palette.petalBase, tip: palette.petalTip, rim: palette.petalRim },
      });
      const count = Math.max(6, Math.round(config.petalCount));
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + random.range(-0.04, 0.04);
        const scale = random.range(0.92, 1.05);
        composer.add(
          outerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.04, 0.16), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      const innerGeometry = createBotanicalSurfaceGeometry({
        length: config.bloomRadius * 0.66,
        halfWidth: config.bloomRadius * 0.24,
        arch: config.bloomRadius * 0.12,
        tipLift: config.bloomRadius * 0.03,
        cup: 0.5,
        baseWidth: 0.12,
        uSegments: 12,
        vSegments: 6,
        colors: { base: palette.petalRim, tip: palette.petalTip, rim: palette.petalBase },
      });
      for (let index = 0; index < count; index += 1) {
        const angle = ((index + 0.5) / count) * Math.PI * 2;
        composer.add(
          innerGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, angle, 0] },
            { rotation: [-random.range(0.22, 0.36), 0, 0] },
          ),
        );
      }
    }

    const centerRadius = config.bloomRadius * (config.style === 'tulip' ? 0.2 : 0.29);
    const centerHeight = config.bloomRadius * (config.style === 'tulip' ? 0.3 : 0.36);
    const center = createLatheGeometry(
      [
        [0, 0],
        [centerRadius, 0],
        [centerRadius * 1.08, centerHeight * 0.28],
        [centerRadius * 0.9, centerHeight * 0.62],
        [centerRadius * 0.52, centerHeight * 0.88],
        [0, centerHeight],
      ],
      { segments: 24 },
    );
    const centerOffset = config.style === 'tulip' ? config.bloomRadius * 0.12 : 0.02;
    composer.add(center, centerMaterial, multiplyMatrices(headMatrix, { position: [0, centerOffset, 0] }));

    return composer.build('GardenFlower');
  },
});

export function validateFlowerConfig(config: Readonly<FlowerConfig>): void {
  if (config.height < 0.2 || config.height > 3) {
    throw new RangeError('Flower height must be between 0.2 and 3 meters.');
  }
  if (config.stemRadius < 0.008 || config.stemRadius > 0.12) {
    throw new RangeError('Flower stemRadius must be between 0.008 and 0.12 meters.');
  }
  if (config.bloomRadius < 0.08 || config.bloomRadius > 0.9) {
    throw new RangeError('Flower bloomRadius must be between 0.08 and 0.9 meters.');
  }
  if (!Number.isInteger(config.petalCount) || config.petalCount < 5 || config.petalCount > 24) {
    throw new RangeError('Flower petalCount must be an integer from 5 to 24.');
  }
  if (!Number.isInteger(config.leafCount) || config.leafCount < 0 || config.leafCount > 10) {
    throw new RangeError('Flower leafCount must be an integer from 0 to 10.');
  }
}
