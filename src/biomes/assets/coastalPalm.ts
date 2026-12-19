import { CatmullRomCurve3, Vector3, type Group } from 'three';
import {
  applyVerticalGradient,
  createBotanicalSurfaceGeometry,
  createMatrix,
  createOrganicBlobGeometry,
  createSweepGeometry,
  multiplyMatrices,
} from '../../geometry';
import { lerp } from '../../utilities/math';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';

export interface CoastalPalmPalette {
  trunkShadow: string;
  trunk: string;
  trunkLight: string;
  frondShadow: string;
  frond: string;
  frondLight: string;
  coconut: string;
}

export interface CoastalPalmConfig {
  height: number;
  lean: number;
  trunkRadius: number;
  frondCount: number;
  frondLength: number;
  frondWidth: number;
  palette: CoastalPalmPalette;
}

export const COASTAL_PALM_PALETTES: Readonly<Record<'seafoam' | 'sunset' | 'lagoon', CoastalPalmPalette>> =
  Object.freeze({
    seafoam: Object.freeze({
      trunkShadow: '#8e6f66',
      trunk: '#c59b7f',
      trunkLight: '#f4d4b4',
      frondShadow: '#2f907e',
      frond: '#57ba91',
      frondLight: '#b8efc4',
      coconut: '#8c6c58',
    }),
    sunset: Object.freeze({
      trunkShadow: '#9b7266',
      trunk: '#d4a887',
      trunkLight: '#ffe0bd',
      frondShadow: '#388f77',
      frond: '#67bd8d',
      frondLight: '#d1f2b9',
      coconut: '#916d57',
    }),
    lagoon: Object.freeze({
      trunkShadow: '#7e7078',
      trunk: '#b69c95',
      trunkLight: '#eed7c8',
      frondShadow: '#2f8491',
      frond: '#55b8b2',
      frondLight: '#bdeee0',
      coconut: '#806b62',
    }),
  });

export const coastalPalmDefaults: Readonly<CoastalPalmConfig> = Object.freeze({
  height: 3.35,
  lean: 0.72,
  trunkRadius: 0.15,
  frondCount: 8,
  frondLength: 1.72,
  frondWidth: 0.2,
  palette: COASTAL_PALM_PALETTES.seafoam,
});

export const coastalPalmAsset = defineProceduralAsset<CoastalPalmConfig>({
  kind: 'biome.coastal-palm',
  displayName: 'Coastal Palm',
  revision: 1,
  tags: ['biome', 'palm', 'coast', 'procedural'],
  defaultConfig: coastalPalmDefaults,
  build(config, context): Group {
    validateCoastalPalmConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('coastal-palm');
    const palette = config.palette;
    const trunkMaterial = context.materials.getStandard('biome.palm.trunk', {
      color: '#ffffff',
      roughness: 0.7,
      vertexColors: true,
    });
    const frondMaterial = context.materials.getPreset('biome.palm.frond', 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.5,
      clearcoat: 0.14,
      sheen: 0.34,
      sheenColor: palette.frondLight,
    });

    const leanAngle = random.range(0, Math.PI * 2);
    const leanX = Math.cos(leanAngle) * config.lean;
    const leanZ = Math.sin(leanAngle) * config.lean;
    const curve = new CatmullRomCurve3(
      [
        new Vector3(0, 0, 0),
        new Vector3(leanX * 0.1, config.height * 0.24, leanZ * 0.1),
        new Vector3(leanX * 0.42, config.height * 0.55, leanZ * 0.42),
        new Vector3(leanX * 0.86, config.height * 0.86, leanZ * 0.86),
        new Vector3(leanX, config.height * 0.95, leanZ),
      ],
      false,
      'centripetal',
    );
    const trunk = createSweepGeometry(curve, {
      tubularSegments: 13,
      radialSegments: 7,
      radius: (t) =>
        lerp(config.trunkRadius, config.trunkRadius * 0.42, t) *
        (1 + 0.08 * Math.sin(t * Math.PI * 9) * (1 - t * 0.4)),
    });
    applyVerticalGradient(trunk, [
      { offset: 0, color: palette.trunkShadow },
      { offset: 0.52, color: palette.trunk },
      { offset: 1, color: palette.trunkLight },
    ]);
    composer.add(trunk, trunkMaterial);

    const crown = curve.getPointAt(1);
    const frond = createBotanicalSurfaceGeometry({
      length: config.frondLength,
      halfWidth: config.frondWidth,
      arch: config.frondLength * 0.35,
      tipLift: -config.frondLength * 0.29,
      cup: 0.44,
      baseWidth: 0.075,
      profilePower: 0.72,
      ruffleFrequency: 5,
      ruffleAmount: 0.085,
      uSegments: 10,
      vSegments: 4,
      colors: { base: palette.frondShadow, tip: palette.frond, rim: palette.frondLight },
    });
    for (let index = 0; index < config.frondCount; index += 1) {
      const angle = (index / config.frondCount) * Math.PI * 2 + random.range(-0.13, 0.13);
      const scale = random.range(0.82, 1.08);
      composer.add(
        frond,
        frondMaterial,
        multiplyMatrices(
          createMatrix({ position: [crown.x, crown.y, crown.z] }),
          { rotation: [0, angle, 0] },
          { rotation: [-random.range(0.08, 0.3), 0, random.range(-0.07, 0.07)] },
          { scale: [random.range(0.88, 1.12) * scale, scale, scale] },
        ),
      );
    }
    const innerCount = 4;
    for (let index = 0; index < innerCount; index += 1) {
      const angle = ((index + 0.5) / innerCount) * Math.PI * 2 + random.range(-0.15, 0.15);
      const scale = random.range(0.52, 0.7);
      composer.add(
        frond,
        frondMaterial,
        multiplyMatrices(
          createMatrix({ position: [crown.x, crown.y + 0.025, crown.z] }),
          { rotation: [0, angle, 0] },
          { rotation: [-random.range(0.32, 0.5), 0, random.range(-0.05, 0.05)] },
          { scale: [scale * 0.9, scale, scale] },
        ),
      );
    }

    const coconut = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: 8,
      heightSegments: 5,
      lobes: 5,
      lobeAmplitude: 0.1,
      verticalSquash: 0.92,
      noiseAmplitude: 0.05,
      seed: 17,
    });
    applyVerticalGradient(coconut, [
      { offset: 0, color: palette.trunkShadow },
      { offset: 0.6, color: palette.coconut },
      { offset: 1, color: palette.trunkLight },
    ]);
    for (let index = 0; index < 3; index += 1) {
      const angle = index * 2.094 + random.range(-0.25, 0.25);
      composer.add(
        coconut,
        trunkMaterial,
        createMatrix({
          position: [
            crown.x + Math.cos(angle) * 0.12,
            crown.y - 0.13 - (index % 2) * 0.025,
            crown.z + Math.sin(angle) * 0.12,
          ],
          rotation: [0, angle, 0],
          scale: [0.095, 0.105, 0.095],
        }),
      );
    }
    return composer.build('CoastalPalm');
  },
});

export function validateCoastalPalmConfig(config: Readonly<CoastalPalmConfig>): void {
  if (config.height < 1.6 || config.height > 6.5) {
    throw new RangeError('Coastal palm height must be between 1.6 and 6.5 meters.');
  }
  if (config.lean < 0 || config.lean > 2.5) {
    throw new RangeError('Coastal palm lean must be between 0 and 2.5 meters.');
  }
  if (config.trunkRadius < 0.06 || config.trunkRadius > 0.5) {
    throw new RangeError('Coastal palm trunkRadius must be between 0.06 and 0.5 meters.');
  }
  if (!Number.isInteger(config.frondCount) || config.frondCount < 5 || config.frondCount > 14) {
    throw new RangeError('Coastal palm frondCount must be an integer from 5 to 14.');
  }
  if (config.frondLength < 0.6 || config.frondLength > 3.5) {
    throw new RangeError('Coastal palm frondLength must be between 0.6 and 3.5 meters.');
  }
  if (config.frondWidth < 0.07 || config.frondWidth > 0.7) {
    throw new RangeError('Coastal palm frondWidth must be between 0.07 and 0.7 meters.');
  }
}
