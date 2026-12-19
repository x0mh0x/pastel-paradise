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

export interface LuminousFloraPalette {
  stemShadow: string;
  stem: string;
  stemLight: string;
  leafShadow: string;
  leaf: string;
  leafLight: string;
  petalBase: string;
  petalTip: string;
  petalRim: string;
  glow: string;
  core: string;
}

export interface LuminousFloraConfig {
  flowerCount: number;
  height: number;
  bloomRadius: number;
  petalCount: number;
  palette: LuminousFloraPalette;
  emissiveIntensity: number;
}

export const LUMINOUS_FLORA_PALETTES: Readonly<Record<'moonblue' | 'orchard' | 'rosequartz', LuminousFloraPalette>> =
  Object.freeze({
    moonblue: Object.freeze({
      stemShadow: '#3e7c83',
      stem: '#67b2ac',
      stemLight: '#b8ebe0',
      leafShadow: '#39777b',
      leaf: '#63afa5',
      leafLight: '#c6f2e1',
      petalBase: '#f4f2ff',
      petalTip: '#7f9bf4',
      petalRim: '#c7d4ff',
      glow: '#8ea8ff',
      core: '#fff2ad',
    }),
    orchard: Object.freeze({
      stemShadow: '#567c9d',
      stem: '#83b3c7',
      stemLight: '#c9edf2',
      leafShadow: '#487d8d',
      leaf: '#76b6b8',
      leafLight: '#d3f2df',
      petalBase: '#fff3ff',
      petalTip: '#c58bf0',
      petalRim: '#efd4ff',
      glow: '#d9a1ff',
      core: '#fff0b0',
    }),
    rosequartz: Object.freeze({
      stemShadow: '#6b789f',
      stem: '#9aaed0',
      stemLight: '#d7e6f7',
      leafShadow: '#557b95',
      leaf: '#86b6be',
      leafLight: '#d9f1e9',
      petalBase: '#fff5fb',
      petalTip: '#ef8ec9',
      petalRim: '#ffd2ea',
      glow: '#ff9fd8',
      core: '#fff2b8',
    }),
  });

export const luminousFloraDefaults: Readonly<LuminousFloraConfig> = Object.freeze({
  flowerCount: 2,
  height: 0.68,
  bloomRadius: 0.22,
  petalCount: 6,
  palette: LUMINOUS_FLORA_PALETTES.moonblue,
  emissiveIntensity: 0.6,
});

export const luminousFloraAsset = defineProceduralAsset<LuminousFloraConfig>({
  kind: 'biome.luminous-flora',
  displayName: 'Luminous Flora',
  revision: 1,
  tags: ['biome', 'flower', 'starlight', 'luminous', 'procedural'],
  defaultConfig: luminousFloraDefaults,
  build(config, context): Group {
    validateLuminousFloraConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('luminous-flora');
    const palette = config.palette;
    const foliageMaterial = context.materials.getStandard('biome.luminous.foliage', {
      color: '#ffffff',
      roughness: 0.58,
      vertexColors: true,
    });
    const petalMaterial = context.materials.getPreset(`biome.luminous.petal:${palette.glow}`, 'petal', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.32,
      clearcoat: 0.24,
      sheen: 0.72,
      sheenColor: palette.petalRim,
      emissive: palette.glow,
      emissiveIntensity: 0.11,
    });
    const coreMaterial = context.materials.getStandard(`biome.luminous.core:${palette.glow}`, {
      color: palette.core,
      roughness: 0.3,
      emissive: palette.glow,
      emissiveIntensity: config.emissiveIntensity,
    });

    const outerPetal = createBotanicalSurfaceGeometry({
      length: config.bloomRadius,
      halfWidth: config.bloomRadius * 0.34,
      arch: config.bloomRadius * 0.26,
      tipLift: config.bloomRadius * 0.08,
      cup: 0.68,
      baseWidth: 0.1,
      profilePower: 0.64,
      uSegments: 6,
      vSegments: 3,
      colors: { base: palette.petalBase, tip: palette.petalTip, rim: palette.petalRim },
    });
    const leaf = createBotanicalSurfaceGeometry({
      length: config.height * 0.3,
      halfWidth: config.height * 0.085,
      arch: config.height * 0.1,
      tipLift: config.height * 0.03,
      cup: 0.46,
      baseWidth: 0.04,
      profilePower: 0.78,
      uSegments: 6,
      vSegments: 3,
      colors: { base: palette.leafShadow, tip: palette.leaf, rim: palette.leafLight },
    });
    const core = createLatheGeometry(
      [
        [0, 0],
        [config.bloomRadius * 0.18, 0],
        [config.bloomRadius * 0.26, config.bloomRadius * 0.14],
        [config.bloomRadius * 0.22, config.bloomRadius * 0.29],
        [0, config.bloomRadius * 0.36],
      ],
      { segments: 10 },
    );

    for (let flowerIndex = 0; flowerIndex < config.flowerCount; flowerIndex += 1) {
      const angle = flowerIndex * 2.399963 + random.range(-0.25, 0.25);
      const distance = flowerIndex === 0 ? 0 : config.height * random.range(0.18, 0.32);
      const baseX = Math.cos(angle) * distance;
      const baseZ = Math.sin(angle) * distance;
      const flowerHeight = config.height * (flowerIndex === 0 ? 1 : random.range(0.76, 0.96));
      const leanX = random.range(-0.1, 0.1) * flowerHeight;
      const leanZ = random.range(-0.1, 0.1) * flowerHeight;
      const curve = new CatmullRomCurve3(
        [
          new Vector3(baseX, 0, baseZ),
          new Vector3(baseX + leanX * 0.15, flowerHeight * 0.35, baseZ + leanZ * 0.15),
          new Vector3(baseX + leanX * 0.6, flowerHeight * 0.72, baseZ + leanZ * 0.6),
          new Vector3(baseX + leanX, flowerHeight, baseZ + leanZ),
        ],
        false,
        'centripetal',
      );
      const stem = createBranchGeometry(
        {
          points: curve.getPoints(5),
          radiusStart: 0.014,
          radiusEnd: 0.009,
          depth: 0,
        },
        { tubularSegments: 6, radialSegments: 4, bulge: 0.04 },
      );
      applyVerticalGradient(stem, [
        { offset: 0, color: palette.stemShadow },
        { offset: 0.56, color: palette.stem },
        { offset: 1, color: palette.stemLight },
      ]);
      composer.add(stem, foliageMaterial);

      for (let leafIndex = 0; leafIndex < 2; leafIndex += 1) {
        const point = curve.getPointAt(leafIndex === 0 ? 0.28 : 0.48);
        const leafAngle = angle + leafIndex * Math.PI + random.range(-0.3, 0.3);
        const leafScale = random.range(0.82, 1.05);
        composer.add(
          leaf,
          foliageMaterial,
          multiplyMatrices(
            createMatrix({ position: [point.x, point.y, point.z] }),
            { rotation: [0, leafAngle, 0] },
            { rotation: [-random.range(0.12, 0.28), 0, random.range(-0.08, 0.08)] },
            { scale: [leafScale, leafScale, leafScale] },
          ),
        );
      }

      const tip = curve.getPointAt(1);
      const headMatrix = multiplyMatrices(
        createMatrix({ position: [tip.x, tip.y, tip.z] }),
        { rotation: [0.06, random.range(0, Math.PI * 2), 0] },
      );
      for (let petalIndex = 0; petalIndex < config.petalCount; petalIndex += 1) {
        const petalAngle = (petalIndex / config.petalCount) * Math.PI * 2 + random.range(-0.05, 0.05);
        const scale = random.range(0.92, 1.06);
        composer.add(
          outerPetal,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, petalAngle, 0] },
            { rotation: [-random.range(0.16, 0.3), 0, 0] },
            { scale: [scale, scale, scale] },
          ),
        );
      }
      const innerCount = 3;
      for (let petalIndex = 0; petalIndex < innerCount; petalIndex += 1) {
        const petalAngle = ((petalIndex + 0.5) / innerCount) * Math.PI * 2;
        composer.add(
          outerPetal,
          petalMaterial,
          multiplyMatrices(
            headMatrix,
            { rotation: [0, petalAngle, 0] },
            { rotation: [-random.range(0.52, 0.72), 0, 0] },
            { scale: [0.62, 0.62, 0.62] },
          ),
        );
      }
      composer.add(
        core,
        coreMaterial,
        multiplyMatrices(headMatrix, { position: [0, config.bloomRadius * 0.08, 0] }),
      );
    }
    return composer.build('LuminousFlora');
  },
});

export function validateLuminousFloraConfig(config: Readonly<LuminousFloraConfig>): void {
  if (!Number.isInteger(config.flowerCount) || config.flowerCount < 1 || config.flowerCount > 5) {
    throw new RangeError('Luminous flora flowerCount must be an integer from 1 to 5.');
  }
  if (config.height < 0.25 || config.height > 1.5) {
    throw new RangeError('Luminous flora height must be between 0.25 and 1.5 meters.');
  }
  if (config.bloomRadius < 0.1 || config.bloomRadius > 0.55) {
    throw new RangeError('Luminous flora bloomRadius must be between 0.1 and 0.55 meters.');
  }
  if (!Number.isInteger(config.petalCount) || config.petalCount < 4 || config.petalCount > 12) {
    throw new RangeError('Luminous flora petalCount must be an integer from 4 to 12.');
  }
  if (config.emissiveIntensity < 0 || config.emissiveIntensity > 1.4) {
    throw new RangeError('Luminous flora emissiveIntensity must be between 0 and 1.4.');
  }
}
