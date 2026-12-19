import { CatmullRomCurve3, Vector3, type Group } from 'three';
import {
  applyVerticalGradient,
  createBotanicalSurfaceGeometry,
  createBranchGeometry,
  createLatheGeometry,
  createMatrix,
  multiplyMatrices,
} from '../../geometry';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { applySolidVertexColor } from './assetUtils';

export interface WildflowerPalette {
  stem: string;
  leafShadow: string;
  leaf: string;
  leafLight: string;
  petalBase: string;
  petalTip: string;
  petalRim: string;
  center: string;
}

export interface WildflowerClusterConfig {
  flowerCount: number;
  height: number;
  bloomRadius: number;
  petalCount: number;
  palette: WildflowerPalette;
}

export const WILDFLOWER_PALETTES: Readonly<
  Record<'rose' | 'butter' | 'lavender' | 'coral' | 'cloud', WildflowerPalette>
> = Object.freeze({
  rose: Object.freeze({
    stem: '#5fb08b',
    leafShadow: '#408f78',
    leaf: '#6fc397',
    leafLight: '#c4efd0',
    petalBase: '#fff3f8',
    petalTip: '#ff82b4',
    petalRim: '#ffd1e3',
    center: '#ffd05f',
  }),
  butter: Object.freeze({
    stem: '#66ad84',
    leafShadow: '#4b9674',
    leaf: '#7bc594',
    leafLight: '#d8f2c0',
    petalBase: '#fffbea',
    petalTip: '#ffc94f',
    petalRim: '#fff1a7',
    center: '#e89a48',
  }),
  lavender: Object.freeze({
    stem: '#69ad96',
    leafShadow: '#4d9784',
    leaf: '#79c4a5',
    leafLight: '#d4f2df',
    petalBase: '#fbf1ff',
    petalTip: '#aa7df2',
    petalRim: '#e5cfff',
    center: '#ffe07c',
  }),
  coral: Object.freeze({
    stem: '#63b092',
    leafShadow: '#48947e',
    leaf: '#74c29f',
    leafLight: '#cef0dc',
    petalBase: '#fff3ec',
    petalTip: '#ff8d78',
    petalRim: '#ffd0bc',
    center: '#ffdb70',
  }),
  cloud: Object.freeze({
    stem: '#66a993',
    leafShadow: '#4d9484',
    leaf: '#7cc0aa',
    leafLight: '#d7f1e5',
    petalBase: '#ffffff',
    petalTip: '#cfc4ff',
    petalRim: '#f3edff',
    center: '#ffe17a',
  }),
});

export const wildflowerClusterDefaults: Readonly<WildflowerClusterConfig> = Object.freeze({
  flowerCount: 3,
  height: 0.48,
  bloomRadius: 0.18,
  petalCount: 5,
  palette: WILDFLOWER_PALETTES.rose,
});

export const wildflowerClusterAsset = defineProceduralAsset<WildflowerClusterConfig>({
  kind: 'biome.wildflower-cluster',
  displayName: 'Wildflower Cluster',
  revision: 1,
  tags: ['biome', 'flower', 'meadow', 'procedural'],
  defaultConfig: wildflowerClusterDefaults,
  build(config, context): Group {
    validateWildflowerClusterConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('wildflower-cluster');
    const palette = config.palette;
    const foliageMaterial = context.materials.getStandard('biome.wildflower.foliage', {
      color: '#ffffff',
      roughness: 0.64,
      vertexColors: true,
    });
    const petalMaterial = context.materials.getPreset(`biome.wildflower.petal:${palette.petalTip}`, 'petal', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.4,
      clearcoat: 0.22,
      sheen: 0.58,
      sheenColor: palette.petalRim,
    });

    const petalGeometry = createBotanicalSurfaceGeometry({
      length: config.bloomRadius,
      halfWidth: config.bloomRadius * 0.35,
      arch: config.bloomRadius * 0.18,
      tipLift: config.bloomRadius * 0.04,
      cup: 0.56,
      baseWidth: 0.12,
      profilePower: 0.68,
      uSegments: 5,
      vSegments: 3,
      colors: { base: palette.petalBase, tip: palette.petalTip, rim: palette.petalRim },
    });
    const leafGeometry = createBotanicalSurfaceGeometry({
      length: config.height * 0.3,
      halfWidth: config.height * 0.09,
      arch: config.height * 0.09,
      tipLift: config.height * 0.025,
      cup: 0.42,
      baseWidth: 0.045,
      profilePower: 0.78,
      uSegments: 6,
      vSegments: 3,
      colors: { base: palette.leafShadow, tip: palette.leaf, rim: palette.leafLight },
    });
    const centerGeometry = createLatheGeometry(
      [
        [0, 0],
        [config.bloomRadius * 0.25, 0],
        [config.bloomRadius * 0.29, config.bloomRadius * 0.1],
        [config.bloomRadius * 0.2, config.bloomRadius * 0.23],
        [0, config.bloomRadius * 0.28],
      ],
      { segments: 8 },
    );
    applySolidVertexColor(centerGeometry, palette.center);

    for (let flowerIndex = 0; flowerIndex < config.flowerCount; flowerIndex += 1) {
      const angle = flowerIndex * 2.399963 + random.range(-0.35, 0.35);
      const distance = flowerIndex === 0 ? 0 : config.height * random.range(0.13, 0.34);
      const baseX = Math.cos(angle) * distance;
      const baseZ = Math.sin(angle) * distance;
      const flowerHeight = config.height * (flowerIndex === 0 ? 1 : random.range(0.68, 0.96));
      const leanX = random.range(-0.12, 0.12) * flowerHeight;
      const leanZ = random.range(-0.1, 0.1) * flowerHeight;
      const curve = new CatmullRomCurve3(
        [
          new Vector3(baseX, 0, baseZ),
          new Vector3(baseX + leanX * 0.15, flowerHeight * 0.35, baseZ + leanZ * 0.15),
          new Vector3(baseX + leanX * 0.58, flowerHeight * 0.7, baseZ + leanZ * 0.58),
          new Vector3(baseX + leanX, flowerHeight, baseZ + leanZ),
        ],
        false,
        'centripetal',
      );
      const stem = createBranchGeometry(
        {
          points: curve.getPoints(5),
          radiusStart: 0.012,
          radiusEnd: 0.008,
          depth: 0,
        },
        { tubularSegments: 5, radialSegments: 4, bulge: 0.04 },
      );
      applyVerticalGradient(stem, [
        { offset: 0, color: palette.leafShadow },
        { offset: 0.55, color: palette.stem },
        { offset: 1, color: palette.leafLight },
      ]);
      composer.add(stem, foliageMaterial);

      const leafCount = flowerIndex === 0 ? 2 : 1;
      for (let leafIndex = 0; leafIndex < leafCount; leafIndex += 1) {
        const t = leafIndex === 0 ? 0.26 : 0.44;
        const point = curve.getPointAt(t);
        const leafAngle = angle + leafIndex * Math.PI + random.range(-0.35, 0.35);
        const leafScale = random.range(0.8, 1.08);
        composer.add(
          leafGeometry,
          foliageMaterial,
          multiplyMatrices(
            createMatrix({ position: [point.x, point.y, point.z] }),
            { rotation: [0, leafAngle, 0] },
            { rotation: [-random.range(0.1, 0.26), 0, random.range(-0.1, 0.1)] },
            { scale: [leafScale, leafScale, leafScale] },
          ),
        );
      }

      const tip = curve.getPointAt(1);
      const headMatrix = multiplyMatrices(
        createMatrix({ position: [tip.x, tip.y, tip.z] }),
        { rotation: [0.12, random.range(0, Math.PI * 2), 0] },
      );
      for (let petalIndex = 0; petalIndex < config.petalCount; petalIndex += 1) {
        const petalAngle = (petalIndex / config.petalCount) * Math.PI * 2 + random.range(-0.06, 0.06);
        const scale = random.range(0.9, 1.08);
        composer.add(
          petalGeometry,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, petalAngle, 0] },
            { rotation: [-random.range(0.06, 0.2), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      composer.add(centerGeometry, petalMaterial, multiplyMatrices(headMatrix, { position: [0, 0.018, 0] }));
    }
    return composer.build('WildflowerCluster');
  },
});

export function validateWildflowerClusterConfig(config: Readonly<WildflowerClusterConfig>): void {
  if (!Number.isInteger(config.flowerCount) || config.flowerCount < 1 || config.flowerCount > 6) {
    throw new RangeError('Wildflower cluster flowerCount must be an integer from 1 to 6.');
  }
  if (config.height < 0.16 || config.height > 1.1) {
    throw new RangeError('Wildflower cluster height must be between 0.16 and 1.1 meters.');
  }
  if (config.bloomRadius < 0.06 || config.bloomRadius > 0.42) {
    throw new RangeError('Wildflower bloomRadius must be between 0.06 and 0.42 meters.');
  }
  if (!Number.isInteger(config.petalCount) || config.petalCount < 4 || config.petalCount > 12) {
    throw new RangeError('Wildflower petalCount must be an integer from 4 to 12.');
  }
}
