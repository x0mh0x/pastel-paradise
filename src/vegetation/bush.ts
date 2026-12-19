import type { Group } from 'three';
import {
  applyVerticalGradient,
  createBranchGeometry,
  createMatrix,
  createOrganicBlobGeometry,
  generateBranchPaths,
} from '../geometry';
import { defineProceduralAsset } from '../procedural/defineProceduralAsset';
import { MeshComposer } from '../procedural/MeshComposer';

export type BushStyle = 'pom' | 'berry' | 'leafy';

export interface BushPalette {
  stem: string;
  leafShadow: string;
  leaf: string;
  leafLight: string;
  accentA: string;
  accentB: string;
}

export interface BushConfig {
  radius: number;
  height: number;
  puffCount: number;
  stems: number;
  accentDensity: number;
  style: BushStyle;
  palette: BushPalette;
}

export const BUSH_PALETTES: Readonly<Record<'mintRose' | 'berry' | 'lilac' | 'meadow', BushPalette>> = Object.freeze({
  mintRose: Object.freeze({
    stem: '#8d7567',
    leafShadow: '#4eaf8f',
    leaf: '#7bd5ab',
    leafLight: '#c4f5d6',
    accentA: '#ff9fc5',
    accentB: '#ffd4e4',
  }),
  berry: Object.freeze({
    stem: '#8b6f67',
    leafShadow: '#4d9e83',
    leaf: '#78c9a1',
    leafLight: '#c8f2d8',
    accentA: '#ff7fa8',
    accentB: '#ffb56e',
  }),
  lilac: Object.freeze({
    stem: '#8f7883',
    leafShadow: '#75a8bd',
    leaf: '#a5d7cf',
    leafLight: '#ddf8e8',
    accentA: '#c59aff',
    accentB: '#ffc5ea',
  }),
  meadow: Object.freeze({
    stem: '#8f7a5d',
    leafShadow: '#70aa63',
    leaf: '#a6d77e',
    leafLight: '#e3f6bc',
    accentA: '#ffe078',
    accentB: '#fff5c8',
  }),
});

export const bushDefaults: Readonly<BushConfig> = Object.freeze({
  radius: 0.78,
  height: 0.88,
  puffCount: 7,
  stems: 4,
  accentDensity: 0.55,
  style: 'pom',
  palette: BUSH_PALETTES.mintRose,
});

export const bushAsset = defineProceduralAsset<BushConfig>({
  kind: 'vegetation.bush',
  displayName: 'Flowering Bush',
  revision: 1,
  tags: ['vegetation', 'bush', 'shrub', 'organic', 'procedural'],
  defaultConfig: bushDefaults,
  build(config, context): Group {
    validateBushConfig(config);
    const palette = config.palette;
    const composer = new MeshComposer(context.resources);
    const stemMaterial = context.materials.getPreset(`wood:${palette.stem}`, 'naturalWood', {
      color: palette.stem,
      roughness: 0.68,
    });
    const canopyMaterial = context.materials.getPreset(`canopy:${palette.leaf}`, 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.55,
      clearcoat: 0.14,
      sheen: 0.36,
      sheenColor: palette.leafLight,
    });

    const random = context.random.fork('bush-structure');
    const paths = generateBranchPaths(
      {
        length: config.height * 0.42,
        radius: Math.min(0.085, config.height * 0.075),
        maxDepth: 1,
        childrenMin: Math.max(2, config.stems - 1),
        childrenMax: config.stems,
        spread: 1.02,
        lengthDecay: 0.6,
        radiusDecay: 0.56,
        curl: 0.18,
      },
      random,
    );
    for (const path of paths) {
      composer.add(
        createBranchGeometry(path, { tubularSegments: 8, radialSegments: 6, bulge: 0.08 }),
        stemMaterial,
      );
    }

    const basePuff = Math.min(config.radius * 0.53, config.height * 0.46);
    const style =
      config.style === 'berry'
        ? { lobes: 6, amplitude: 0.15, squash: 0.86, accentScale: 0.105, accentCount: 1.25 }
        : config.style === 'leafy'
          ? { lobes: 8, amplitude: 0.19, squash: 0.82, accentScale: 0.08, accentCount: 0.65 }
          : { lobes: 6, amplitude: 0.13, squash: 0.9, accentScale: 0.145, accentCount: 1 };
    const templates = [0, 1].map((index) => {
      const blob = createOrganicBlobGeometry({
        radius: 1,
        widthSegments: 13,
        heightSegments: 8,
        lobes: style.lobes,
        lobeAmplitude: style.amplitude,
        verticalSquash: style.squash,
        noiseAmplitude: 0.11,
        seed: random.integer(1, 100_000) + index * 13,
      });
      applyVerticalGradient(blob, [
        { offset: 0, color: palette.leafShadow },
        { offset: 0.48, color: palette.leaf },
        { offset: 1, color: palette.leafLight },
      ]);
      return blob;
    });

    interface Puff {
      center: [number, number, number];
      radius: number;
      rotation: [number, number, number];
    }
    const puffs: Puff[] = [
      {
        center: [random.range(-0.04, 0.04), config.height - basePuff * style.squash * 0.8, random.range(-0.04, 0.04)],
        radius: basePuff * 1.05,
        rotation: [0, random.range(0, Math.PI * 2), 0],
      },
    ];
    const anchors = paths.filter((path) => path.depth >= 1);
    for (const anchor of anchors) {
      if (puffs.length >= config.puffCount) break;
      const tip = anchor.points[anchor.points.length - 1];
      if (!tip) continue;
      const radius = basePuff * random.range(0.86, 1.05);
      puffs.push({
        center: [tip.x, Math.min(config.height - radius * 0.45, tip.y + radius * 0.12), tip.z],
        radius,
        rotation: [random.range(-0.18, 0.18), random.range(0, Math.PI * 2), random.range(-0.18, 0.18)],
      });
    }
    let extraIndex = 0;
    while (puffs.length < config.puffCount) {
      const angle = extraIndex * 2.399963 + random.range(-0.25, 0.25);
      const distance = config.radius * random.range(0.34, 0.52);
      const radius = basePuff * random.range(0.76, 0.96);
      puffs.push({
        center: [
          Math.cos(angle) * distance,
          config.height * random.range(0.3, 0.58),
          Math.sin(angle) * distance,
        ],
        radius,
        rotation: [random.range(-0.2, 0.2), random.range(0, Math.PI * 2), random.range(-0.2, 0.2)],
      });
      extraIndex += 1;
    }

    const accentGeometry = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: 8,
      heightSegments: 5,
      lobes: 5,
      lobeAmplitude: 0.17,
      noiseAmplitude: 0.04,
      seed: 31,
    });
    const accentMaterials = [palette.accentA, palette.accentB].map((color) =>
      context.materials.getPreset(`petal:${color}`, 'petal', { color, roughness: 0.42 }),
    );

    puffs.forEach((puff, puffIndex) => {
      const template = templates[puffIndex % templates.length] ?? templates[0];
      if (!template) return;
      const squash = style.squash * random.range(0.95, 1.04);
      composer.add(
        template,
        canopyMaterial,
        createMatrix({
          position: puff.center,
          rotation: puff.rotation,
          scale: [puff.radius, puff.radius * squash, puff.radius],
        }),
      );
      const accents = Math.round(config.accentDensity * style.accentCount * 6 * (puff.radius / basePuff));
      for (let index = 0; index < accents; index += 1) {
        const yDir = random.range(0.05, 1);
        const horizontal = Math.sqrt(Math.max(0, 1 - yDir * yDir));
        const angle = random.range(0, Math.PI * 2);
        const material = accentMaterials[index % accentMaterials.length] ?? accentMaterials[0];
        if (!material) continue;
        const accentRadius = puff.radius * style.accentScale * random.range(0.82, 1.15);
        composer.add(
          accentGeometry,
          material,
          createMatrix({
            position: [
              puff.center[0] + Math.cos(angle) * horizontal * puff.radius * 0.97,
              puff.center[1] + yDir * puff.radius * squash * 0.95,
              puff.center[2] + Math.sin(angle) * horizontal * puff.radius * 0.97,
            ],
            rotation: [index * 0.3, index * 0.7, 0],
            scale: accentRadius,
          }),
        );
      }
    });

    return composer.build('FloweringBush');
  },
});

export function validateBushConfig(config: Readonly<BushConfig>): void {
  if (config.radius < 0.25 || config.radius > 2) {
    throw new RangeError('Bush radius must be between 0.25 and 2 meters.');
  }
  if (config.height < 0.3 || config.height > 2.5) {
    throw new RangeError('Bush height must be between 0.3 and 2.5 meters.');
  }
  if (!Number.isInteger(config.puffCount) || config.puffCount < 3 || config.puffCount > 14) {
    throw new RangeError('Bush puffCount must be an integer from 3 to 14.');
  }
  if (!Number.isInteger(config.stems) || config.stems < 3 || config.stems > 6) {
    throw new RangeError('Bush stems must be an integer from 3 to 6.');
  }
  if (config.accentDensity < 0 || config.accentDensity > 1.5) {
    throw new RangeError('Bush accentDensity must be between 0 and 1.5.');
  }
}
