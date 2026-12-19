import type { Group } from 'three';
import { createLatheGeometry, createMatrix, createRoundedFootprintGeometry } from '../../geometry';
import type { MaterialPresetName } from '../../materials/presets';
import { defineProceduralAsset } from '../defineProceduralAsset';
import { MeshComposer } from '../MeshComposer';

export interface MaterialSamplesConfig {
  columns: number;
  sampleRadius: number;
  sampleHeight: number;
}

export const MATERIAL_SAMPLE_PRESETS: readonly { preset: MaterialPresetName; color: string; label: string }[] =
  Object.freeze([
    { preset: 'paintedWood', color: '#f4bfd4', label: 'Painted wood' },
    { preset: 'naturalWood', color: '#b98361', label: 'Natural wood' },
    { preset: 'stone', color: '#c9c4dd', label: 'Stone' },
    { preset: 'roofThatch', color: '#f39ab8', label: 'Thatch roof' },
    { preset: 'roofTile', color: '#f5a48e', label: 'Tile roof' },
    { preset: 'roofCanvas', color: '#c7a6f5', label: 'Canvas roof' },
    { preset: 'ceramic', color: '#ffe0b8', label: 'Ceramic' },
    { preset: 'plantSurface', color: '#69c4a0', label: 'Plant surface' },
    { preset: 'petal', color: '#ff9fc5', label: 'Petals' },
    { preset: 'leaf', color: '#78cfa6', label: 'Leaves' },
    { preset: 'glass', color: '#8de2f5', label: 'Glass' },
    { preset: 'decorativeMetal', color: '#f2c96d', label: 'Decorative metal' },
  ]);

export const materialSamplesDefaults: Readonly<MaterialSamplesConfig> = Object.freeze({
  columns: 6,
  sampleRadius: 0.17,
  sampleHeight: 0.135,
});

export const materialSamplesAsset = defineProceduralAsset<MaterialSamplesConfig>({
  kind: 'exhibit.material-samples',
  displayName: 'Material Samples',
  revision: 1,
  tags: ['exhibit', 'm1', 'materials', 'validation-garden'],
  defaultConfig: materialSamplesDefaults,
  build(config, context): Group {
    if (!Number.isInteger(config.columns) || config.columns < 4 || config.columns > 8) {
      throw new RangeError('Material sample columns must be an integer from 4 to 8.');
    }
    if (!(config.sampleRadius > 0.08) || !(config.sampleHeight > 0.05)) {
      throw new RangeError('Material sample dimensions are invalid.');
    }
    const composer = new MeshComposer(context.resources);
    const boardMaterial = context.materials.getPreset('sample-board', 'paintedWood', {
      color: '#fff4e6',
      roughness: 0.42,
      clearcoat: 0.32,
    });
    const coasterMaterial = context.materials.getPreset('sample-coasters', 'ceramic', {
      color: '#fffaf4',
      roughness: 0.3,
      clearcoat: 0.55,
    });
    const columns = config.columns;
    const rows = Math.ceil(MATERIAL_SAMPLE_PRESETS.length / columns);
    const spacing = 0.46;
    const width = columns * spacing + 0.32;
    const depth = rows * 0.52 + 0.36;

    const board = createRoundedFootprintGeometry({
      width,
      depth,
      height: 0.18,
      exponent: 4.6,
      segments: 52,
      bevel: 0.06,
    });
    composer.add(board, boardMaterial);

    const coaster = createLatheGeometry(
      [
        [0, 0],
        [config.sampleRadius * 1.18, 0],
        [config.sampleRadius * 1.24, 0.018],
        [config.sampleRadius * 1.18, 0.036],
        [0, 0.04],
      ],
      { segments: 24 },
    );
    const dome = createLatheGeometry(
      [
        [0, 0],
        [0.96, 0],
        [1.06, 0.18],
        [0.98, 0.48],
        [0.76, 0.8],
        [0.38, 0.97],
        [0, 1],
      ],
      { segments: 20 },
    );

    MATERIAL_SAMPLE_PRESETS.forEach((sample, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = (column - (columns - 1) / 2) * spacing;
      const z = (row - (rows - 1) / 2) * 0.52;
      const baseY = 0.18 + 0.018;
      composer.add(coaster, coasterMaterial, createMatrix({ position: [x, baseY, z] }));
      const material = context.materials.getPreset(`sample:${sample.preset}`, sample.preset, {
        color: sample.color,
      });
      composer.add(
        dome,
        material,
        createMatrix({
          position: [x, baseY + 0.036, z],
          scale: [config.sampleRadius, config.sampleHeight, config.sampleRadius],
        }),
        sample.preset === 'glass' ? { castShadow: false, receiveShadow: false } : {},
      );
    });

    return composer.build('MaterialSamples');
  },
});
