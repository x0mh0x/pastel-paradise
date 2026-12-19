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

export type TreeStyle = 'cloud' | 'blossom' | 'pom';

export interface TreePalette {
  trunk: string;
  trunkLight: string;
  canopyShadow: string;
  canopy: string;
  canopyLight: string;
  blossomA: string;
  blossomB: string;
}

export interface StylizedTreeConfig {
  height: number;
  trunkRadius: number;
  canopyRadius: number;
  branchDepth: number;
  childrenMin: number;
  childrenMax: number;
  maxPuffs: number;
  blossomDensity: number;
  style: TreeStyle;
  palette: TreePalette;
}

export const TREE_PALETTES: Readonly<Record<'mint' | 'blossom' | 'apricot', TreePalette>> = Object.freeze({
  mint: Object.freeze({
    trunk: '#a8785f',
    trunkLight: '#ffd9be',
    canopyShadow: '#57b99a',
    canopy: '#86d9ae',
    canopyLight: '#c8f6d3',
    blossomA: '#fff0b8',
    blossomB: '#ffd76f',
  }),
  blossom: Object.freeze({
    trunk: '#b27f6f',
    trunkLight: '#ffe1d4',
    canopyShadow: '#e978a8',
    canopy: '#ffa9c8',
    canopyLight: '#ffe0eb',
    blossomA: '#fff7e6',
    blossomB: '#ffd4e4',
  }),
  apricot: Object.freeze({
    trunk: '#a7745f',
    trunkLight: '#ffe2ca',
    canopyShadow: '#e78858',
    canopy: '#ffb77c',
    canopyLight: '#ffe2b5',
    blossomA: '#fff6d8',
    blossomB: '#ff9e8a',
  }),
});

export const stylizedTreeDefaults: Readonly<StylizedTreeConfig> = Object.freeze({
  height: 3.35,
  trunkRadius: 0.24,
  canopyRadius: 1.12,
  branchDepth: 2,
  childrenMin: 2,
  childrenMax: 3,
  maxPuffs: 16,
  blossomDensity: 0.45,
  style: 'cloud',
  palette: TREE_PALETTES.mint,
});

export const stylizedTreeAsset = defineProceduralAsset<StylizedTreeConfig>({
  kind: 'vegetation.stylized-tree',
  displayName: 'Stylized Tree',
  revision: 1,
  tags: ['vegetation', 'tree', 'organic', 'procedural'],
  defaultConfig: stylizedTreeDefaults,
  build(config, context): Group {
    validateTreeConfig(config);
    const composer = new MeshComposer(context.resources);
    const palette = config.palette;
    const trunkMaterial = context.materials.getPreset(`wood:${palette.trunk}`, 'naturalWood', {
      color: palette.trunk,
      sheenColor: palette.trunkLight,
      roughness: 0.62,
    });
    const canopyMaterial = context.materials.getPreset(`canopy:${palette.canopy}`, 'leaf', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.56,
      clearcoat: 0.14,
      sheen: 0.38,
      sheenColor: palette.canopyLight,
      sheenRoughness: 0.52,
    });

    const random = context.random.fork('tree-structure');
    const paths = generateBranchPaths(
      {
        length: config.height * 0.53,
        radius: config.trunkRadius,
        maxDepth: config.branchDepth,
        childrenMin: config.childrenMin,
        childrenMax: config.childrenMax,
        spread: 0.92,
        lengthDecay: 0.58,
        radiusDecay: 0.56,
        curl: 0.12,
      },
      random,
    );
    for (const path of paths) {
      const branch = createBranchGeometry(path, {
        tubularSegments: path.depth === 0 ? 12 : path.depth === 1 ? 9 : 7,
        radialSegments: path.depth === 0 ? 8 : 6,
        bulge: path.depth === 0 ? 0.12 : 0.06,
      });
      composer.add(branch, trunkMaterial);
    }

    const style =
      config.style === 'pom'
        ? { lobes: 8, amplitude: 0.16, squash: 0.84, blossomScale: 1.15, blossomCount: 1.0 }
        : config.style === 'blossom'
          ? { lobes: 6, amplitude: 0.115, squash: 0.94, blossomScale: 1.08, blossomCount: 1.15 }
          : { lobes: 6, amplitude: 0.13, squash: 0.9, blossomScale: 0.92, blossomCount: 0.85 };

    const templates = [0, 1, 2].map((index) => {
      const blob = createOrganicBlobGeometry({
        radius: 1,
        widthSegments: 14,
        heightSegments: 9,
        lobes: style.lobes,
        lobeAmplitude: style.amplitude,
        verticalSquash: style.squash,
        noiseAmplitude: 0.1,
        seed: random.integer(1, 100_000) + index * 7,
      });
      applyVerticalGradient(blob, [
        { offset: 0, color: palette.canopyShadow },
        { offset: 0.46, color: palette.canopy },
        { offset: 1, color: palette.canopyLight },
      ]);
      return blob;
    });

    interface Puff {
      center: [number, number, number];
      radius: number;
      rotation: [number, number, number];
    }
    const puffs: Puff[] = [];
    const anchors = paths.filter((path) => path.depth >= 1);
    for (const anchor of anchors) {
      if (puffs.length >= config.maxPuffs - 1) break;
      const tip = anchor.points[anchor.points.length - 1];
      if (!tip) continue;
      const depthFactor = anchor.depth === 1 ? 0.84 : 0.66;
      const radius = config.canopyRadius * depthFactor * random.range(0.9, 1.08);
      puffs.push({
        center: [
          tip.x + random.range(-0.08, 0.08),
          tip.y + radius * 0.15 + random.range(-0.04, 0.08),
          tip.z + random.range(-0.08, 0.08),
        ],
        radius,
        rotation: [random.range(-0.2, 0.2), random.range(0, Math.PI * 2), random.range(-0.2, 0.2)],
      });
    }
    const crownRadius = config.canopyRadius * 0.94;
    puffs.push({
      center: [
        random.range(-0.08, 0.08),
        config.height - crownRadius * style.squash * 0.88,
        random.range(-0.08, 0.08),
      ],
      radius: crownRadius,
      rotation: [0, random.range(0, Math.PI * 2), 0],
    });

    const blossomGeometry = createOrganicBlobGeometry({
      radius: 1,
      widthSegments: 8,
      heightSegments: 5,
      lobes: 5,
      lobeAmplitude: 0.18,
      noiseAmplitude: 0.04,
      seed: 23,
    });
    const blossomMaterials = [palette.blossomA, palette.blossomB].map((color) =>
      context.materials.getPreset(`petal:${color}`, 'petal', { color, roughness: 0.42 }),
    );

    puffs.forEach((puff, puffIndex) => {
      const template = templates[puffIndex % templates.length] ?? templates[0];
      if (!template) return;
      const squash = style.squash * random.range(0.94, 1.04);
      composer.add(
        template,
        canopyMaterial,
        createMatrix({
          position: puff.center,
          rotation: puff.rotation,
          scale: [puff.radius, puff.radius * squash, puff.radius],
        }),
      );

      const blossoms = Math.round(
        config.blossomDensity * style.blossomCount * 7 * (puff.radius / config.canopyRadius),
      );
      for (let index = 0; index < blossoms; index += 1) {
        const yDir = random.range(0.08, 1);
        const horizontal = Math.sqrt(Math.max(0, 1 - yDir * yDir));
        const angle = random.range(0, Math.PI * 2);
        const dx = Math.cos(angle) * horizontal;
        const dz = Math.sin(angle) * horizontal;
        const blossomRadius = puff.radius * 0.135 * style.blossomScale * random.range(0.82, 1.18);
        const material = blossomMaterials[index % blossomMaterials.length] ?? blossomMaterials[0];
        if (!material) continue;
        composer.add(
          blossomGeometry,
          material,
          createMatrix({
            position: [
              puff.center[0] + dx * puff.radius * 0.97,
              puff.center[1] + yDir * puff.radius * squash * 0.95,
              puff.center[2] + dz * puff.radius * 0.97,
            ],
            rotation: [index * 0.3, index * 0.8, 0],
            scale: blossomRadius,
          }),
        );
      }
    });

    return composer.build('StylizedTree');
  },
});

export function validateTreeConfig(config: Readonly<StylizedTreeConfig>): void {
  if (config.height < 1 || config.height > 8) {
    throw new RangeError('Stylized Tree height must be between 1 and 8 meters.');
  }
  if (config.trunkRadius < 0.06 || config.trunkRadius > 0.8) {
    throw new RangeError('Stylized Tree trunkRadius must be between 0.06 and 0.8 meters.');
  }
  if (config.canopyRadius < 0.35 || config.canopyRadius > 3.2) {
    throw new RangeError('Stylized Tree canopyRadius must be between 0.35 and 3.2 meters.');
  }
  if (!Number.isInteger(config.branchDepth) || config.branchDepth < 1 || config.branchDepth > 3) {
    throw new RangeError('Stylized Tree branchDepth must be an integer from 1 to 3.');
  }
  if (!Number.isInteger(config.childrenMin) || !Number.isInteger(config.childrenMax)) {
    throw new RangeError('Stylized Tree child counts must be integers.');
  }
  if (config.childrenMin < 2 || config.childrenMax < config.childrenMin || config.childrenMax > 5) {
    throw new RangeError('Stylized Tree child counts must satisfy 2 <= min <= max <= 5.');
  }
  if (!Number.isInteger(config.maxPuffs) || config.maxPuffs < 3 || config.maxPuffs > 32) {
    throw new RangeError('Stylized Tree maxPuffs must be an integer from 3 to 32.');
  }
  if (config.blossomDensity < 0 || config.blossomDensity > 1.5) {
    throw new RangeError('Stylized Tree blossomDensity must be between 0 and 1.5.');
  }
}
