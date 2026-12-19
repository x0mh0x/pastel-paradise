import { Vector3, type Group } from 'three';
import {
  applyVerticalGradient,
  createBranchGeometry,
  generateBranchPaths,
} from '../../geometry';
import { defineProceduralAsset } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';

export interface DriftwoodPalette {
  shadow: string;
  base: string;
  light: string;
}

export interface DriftwoodConfig {
  length: number;
  radius: number;
  branches: number;
  palette: DriftwoodPalette;
}

export const DRIFTWOOD_PALETTES: Readonly<Record<'sunbleached' | 'rosewood', DriftwoodPalette>> =
  Object.freeze({
    sunbleached: Object.freeze({ shadow: '#9f8e86', base: '#d8c7b4', light: '#fff0d9' }),
    rosewood: Object.freeze({ shadow: '#8d7778', base: '#c3a59e', light: '#f3d6c8' }),
  });

export const driftwoodDefaults: Readonly<DriftwoodConfig> = Object.freeze({
  length: 1.55,
  radius: 0.105,
  branches: 3,
  palette: DRIFTWOOD_PALETTES.sunbleached,
});

export const driftwoodAsset = defineProceduralAsset<DriftwoodConfig>({
  kind: 'biome.driftwood',
  displayName: 'Driftwood',
  revision: 1,
  tags: ['biome', 'driftwood', 'coast', 'procedural'],
  defaultConfig: driftwoodDefaults,
  build(config, context): Group {
    validateDriftwoodConfig(config);
    const composer = new MeshComposer(context.resources);
    const random = context.random.fork('driftwood');
    const material = context.materials.getStandard('biome.driftwood', {
      color: '#ffffff',
      roughness: 0.86,
      vertexColors: true,
    });
    const paths = generateBranchPaths(
      {
        origin: new Vector3(-config.length * 0.42, config.radius * 0.72, 0),
        initialDirection: new Vector3(1, 0.055, 0.08),
        length: config.length * 0.82,
        radius: config.radius,
        maxDepth: 1,
        childrenMin: Math.max(2, config.branches - 1),
        childrenMax: config.branches,
        spread: 0.54,
        lengthDecay: 0.48,
        radiusDecay: 0.54,
        curl: 0.17,
      },
      random,
    );
    for (const path of paths) {
      const branch = createBranchGeometry(path, {
        tubularSegments: path.depth === 0 ? 10 : 7,
        radialSegments: 6,
        bulge: path.depth === 0 ? 0.12 : 0.06,
      });
      applyVerticalGradient(
        branch,
        [
          { offset: 0, color: config.palette.shadow },
          { offset: 0.54, color: config.palette.base },
          { offset: 1, color: config.palette.light },
        ],
        'x',
      );
      composer.add(branch, material);
    }
    return composer.build('Driftwood');
  },
});

export function validateDriftwoodConfig(config: Readonly<DriftwoodConfig>): void {
  if (config.length < 0.5 || config.length > 3.8) {
    throw new RangeError('Driftwood length must be between 0.5 and 3.8 meters.');
  }
  if (config.radius < 0.04 || config.radius > 0.34) {
    throw new RangeError('Driftwood radius must be between 0.04 and 0.34 meters.');
  }
  if (!Number.isInteger(config.branches) || config.branches < 2 || config.branches > 5) {
    throw new RangeError('Driftwood branches must be an integer from 2 to 5.');
  }
}
