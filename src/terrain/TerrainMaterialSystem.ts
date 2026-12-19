import { Color } from 'three';
import { REGION_INDEX } from './regions';
import { clamp, smoothstep } from '../utilities/math';
import {
  TERRAIN_MATERIAL_IDS,
  type TerrainMaterialDefinition,
  type TerrainMaterialId,
  type TerrainMaterialSampleInput,
} from './types';

export const TERRAIN_MATERIAL_DEFINITIONS: Readonly<
  Record<TerrainMaterialId, TerrainMaterialDefinition>
> = Object.freeze({
  grass: Object.freeze({
    id: 'grass',
    label: 'Island grass',
    baseColor: '#59ad79',
    accentColor: '#82ca8a',
    detailColor: '#468e70',
    roughness: 0.88,
    description: 'Soft lowland grass with warm sunlit tips.',
  }),
  meadowGrass: Object.freeze({
    id: 'meadowGrass',
    label: 'Meadow grass',
    baseColor: '#7abd78',
    accentColor: '#f1cb6e',
    detailColor: '#e59ab8',
    roughness: 0.86,
    description: 'Sun-washed meadow wash with pollen-gold and blossom-rose variation.',
  }),
  forestGround: Object.freeze({
    id: 'forestGround',
    label: 'Forest ground',
    baseColor: '#3f856d',
    accentColor: '#66a47d',
    detailColor: '#2e625c',
    roughness: 0.9,
    description: 'Cool mossy woodland floor under the future canopy.',
  }),
  sandyBeach: Object.freeze({
    id: 'sandyBeach',
    label: 'Sandy beach',
    baseColor: '#ebc98f',
    accentColor: '#ffe1b3',
    detailColor: '#d4af7a',
    roughness: 0.82,
    description: 'Warm cream sand transitioning into shallow turquoise water.',
  }),
  rockyMountain: Object.freeze({
    id: 'rockyMountain',
    label: 'Rocky mountain',
    baseColor: '#9d90bd',
    accentColor: '#e2d2ee',
    detailColor: '#747697',
    roughness: 0.8,
    description: 'Lavender-grey highland rock lifting into cloudberry snow.',
  }),
  cliff: Object.freeze({
    id: 'cliff',
    label: 'Cliff surface',
    baseColor: '#ad888d',
    accentColor: '#d5b09c',
    detailColor: '#806c7a',
    roughness: 0.86,
    description: 'Warm rose-taupe exposed stone on steep terrain shoulders.',
  }),
  darkSoil: Object.freeze({
    id: 'darkSoil',
    label: 'Dark soil',
    baseColor: '#735f56',
    accentColor: '#927968',
    detailColor: '#554c4f',
    roughness: 0.94,
    description: 'Rich shaded earth beneath woodland and cliff transitions.',
  }),
});

export const TERRAIN_MATERIAL_LIST: readonly TerrainMaterialDefinition[] = Object.freeze(
  TERRAIN_MATERIAL_IDS.map((id) => TERRAIN_MATERIAL_DEFINITIONS[id]),
);

interface ColorTriplet {
  readonly base: Color;
  readonly accent: Color;
  readonly detail: Color;
}

const MATERIAL_COLORS: Readonly<Record<TerrainMaterialId, ColorTriplet>> = Object.freeze(
  Object.fromEntries(
    TERRAIN_MATERIAL_IDS.map((id) => {
      const definition = TERRAIN_MATERIAL_DEFINITIONS[id];
      return [
        id,
        {
          base: new Color(definition.baseColor),
          accent: new Color(definition.accentColor),
          detail: new Color(definition.detailColor),
        },
      ];
    }),
  ) as Record<TerrainMaterialId, ColorTriplet>,
);

const STARLIGHT_TINT = new Color('#b58ae8');
const STARLIGHT_ROSE_TINT = new Color('#d9a2df');
const SNOW_TINT = new Color('#fff6fb');
const WET_SAND_TINT = new Color('#ccaa7d');
const VILLAGE_WARM_TINT = new Color('#cfe3a2');
const scratchColor = new Color();
const scratchTotal = new Color();

/**
 * Computes normalized weights for the seven terrain material families. Region
 * identities influence both elevation and surface character, while height,
 * slope, and deterministic noise smooth every transition.
 */
export function computeTerrainMaterialWeights(
  input: TerrainMaterialSampleInput,
  target: Float32Array,
): Float32Array {
  const regions = input.regionWeights;
  const village = regions[REGION_INDEX['welcome-village']] ?? 0;
  const blossom = regions[REGION_INDEX['blossom-meadows']] ?? 0;
  const woods = regions[REGION_INDEX['whispering-woods']] ?? 0;
  const coast = regions[REGION_INDEX['coral-coast']] ?? 0;
  const peaks = regions[REGION_INDEX['cloudberry-peaks']] ?? 0;
  const starlight = regions[REGION_INDEX['starlight-gardens']] ?? 0;

  const patch = clamp(input.patchNoise, 0, 1);
  const ridge = clamp(input.ridgeNoise, 0, 1);
  const slope = clamp(input.slope, 0, 1);
  const land = smoothstep(-0.08, 0.55, input.height);

  const sandUpper = 1.12 + coast * 0.8;
  const sandLower = 0.55 + coast * 0.45;
  const sand = 1 - smoothstep(sandLower, sandUpper, input.height);
  const vegetation = land * (1 - sand);
  const alpineRockInfluence = peaks * smoothstep(1.9, 4.8, input.height);

  const grass =
    vegetation *
    (1 - alpineRockInfluence * 0.9) *
    clamp(0.25 + 0.75 * (1 - blossom * 0.82 - woods * 0.72 - starlight * 0.45), 0.08, 1);
  const meadow =
    vegetation *
    (blossom * 0.96 + starlight * 0.92 + village * 0.13) *
    (0.68 + 0.32 * patch);
  const forest = vegetation * woods * (0.72 + 0.28 * patch);
  const soil =
    vegetation *
    (woods * (0.2 + 0.42 * slope + 0.18 * (1 - patch)) +
      smoothstep(0.31, 0.56, slope) * 0.16);
  const mountainMask = Math.max(
    alpineRockInfluence * (0.86 + 0.14 * ridge),
    smoothstep(9.2, 13.5, input.height) * 0.72,
  );
  const rock = mountainMask * (1 - sand * 0.74);
  const cliff =
    smoothstep(0.16, 0.42, slope) *
    smoothstep(0.12, 1.25, input.height) *
    (0.52 + 0.08 * peaks + 0.25 * starlight + 0.12 * woods) *
    (1 - sand * 0.86);

  target[0] = grass;
  target[1] = meadow;
  target[2] = forest;
  target[3] = sand;
  target[4] = rock;
  target[5] = cliff;
  target[6] = soil;

  let total = 0;
  for (let index = 0; index < target.length; index += 1) {
    const weight = Math.max(0, target[index] ?? 0);
    target[index] = weight;
    total += weight;
  }
  if (!(total > 1e-8)) {
    target.fill(0);
    target[0] = 1;
    return target;
  }
  for (let index = 0; index < target.length; index += 1) {
    target[index] = (target[index] ?? 0) / total;
  }
  return target;
}

/**
 * Composites the material families into a linear-space vertex color for the
 * terrain PBR material. The optional weights buffer avoids per-vertex allocs.
 */
export function evaluateTerrainMaterialColor(
  input: TerrainMaterialSampleInput,
  weightsTarget?: Float32Array,
): readonly [number, number, number] {
  const weights = weightsTarget ?? new Float32Array(TERRAIN_MATERIAL_IDS.length);
  computeTerrainMaterialWeights(input, weights);

  scratchTotal.setRGB(0, 0, 0);
  const slope = clamp(input.slope, 0, 1);
  const detail = clamp(input.detailNoise, 0, 1);
  const ridge = clamp(input.ridgeNoise, 0, 1);
  for (let index = 0; index < TERRAIN_MATERIAL_IDS.length; index += 1) {
    const id = TERRAIN_MATERIAL_IDS[index];
    const weight = weights[index] ?? 0;
    if (!id || weight <= 0) continue;
    const palette = MATERIAL_COLORS[id];
    const blend = clamp(0.5 + (input.patchNoise - 0.5) * 0.9 + (detail - 0.5) * 0.35, 0, 1);
    scratchColor.lerpColors(palette.base, palette.accent, blend);
    if (id === 'meadowGrass') {
      const blossomPatch = smoothstep(
        0.56,
        0.86,
        clamp(input.patchNoise * 0.62 + detail * 0.38, 0, 1),
      );
      scratchColor.lerp(palette.detail, blossomPatch * 0.5);
    }
    if (id === 'cliff' || id === 'rockyMountain') {
      const band =
        0.5 + 0.5 * Math.sin(input.height * 1.55 + input.ridgeNoise * 4.4 + input.patchNoise * 1.5);
      const strata = clamp((slope - 0.06) * 1.25 + (1 - ridge) * 0.16 + band * 0.22, 0, 0.7);
      scratchColor.lerp(palette.detail, strata);
    } else if (id === 'forestGround' || id === 'darkSoil') {
      const strata = clamp((slope - 0.08) * 1.2 + (1 - detail) * 0.18, 0, 0.55);
      scratchColor.lerp(palette.detail, strata);
    }
    scratchTotal.r += scratchColor.r * weight;
    scratchTotal.g += scratchColor.g * weight;
    scratchTotal.b += scratchColor.b * weight;
  }

  const regions = input.regionWeights;
  const starlight = regions[REGION_INDEX['starlight-gardens']] ?? 0;
  const peaks = regions[REGION_INDEX['cloudberry-peaks']] ?? 0;
  const coast = regions[REGION_INDEX['coral-coast']] ?? 0;
  const village = regions[REGION_INDEX['welcome-village']] ?? 0;
  const sandWeight = weights[TERRAIN_MATERIAL_IDS.indexOf('sandyBeach')] ?? 0;
  const meadowWeight = weights[TERRAIN_MATERIAL_IDS.indexOf('meadowGrass')] ?? 0;
  const grassWeight = weights[TERRAIN_MATERIAL_IDS.indexOf('grass')] ?? 0;

  if (starlight > 0.01) {
    const tintVariation = 0.75 + 0.25 * clamp(input.patchNoise, 0, 1);
    const meadowInfluence = meadowWeight + grassWeight;
    scratchTotal.lerp(
      STARLIGHT_TINT,
      starlight * 0.8 * meadowInfluence * tintVariation,
    );
    const rosePatch = smoothstep(0.52, 0.84, clamp(input.patchNoise, 0, 1));
    scratchTotal.lerp(STARLIGHT_ROSE_TINT, starlight * meadowInfluence * rosePatch * 0.32);
  }
  if (peaks > 0.01) {
    const snow = smoothstep(10.2, 14.6, input.height) * peaks;
    scratchTotal.lerp(SNOW_TINT, snow * 0.86);
  }
  if (coast > 0.01 && sandWeight > 0.15) {
    const wet = (1 - smoothstep(0.06, 0.78, input.height)) * coast * sandWeight;
    scratchTotal.lerp(WET_SAND_TINT, wet * 0.42);
  }
  if (village > 0.01) {
    scratchTotal.lerp(VILLAGE_WARM_TINT, village * 0.08 * grassWeight);
  }

  return [scratchTotal.r, scratchTotal.g, scratchTotal.b];
}

export interface TerrainMaterialEvaluation {
  readonly weights: Readonly<Record<TerrainMaterialId, number>>;
  readonly color: readonly [number, number, number];
}

export function evaluateTerrainMaterials(input: TerrainMaterialSampleInput): TerrainMaterialEvaluation {
  const raw = computeTerrainMaterialWeights(input, new Float32Array(TERRAIN_MATERIAL_IDS.length));
  const weights = Object.fromEntries(
    TERRAIN_MATERIAL_IDS.map((id, index) => [id, raw[index] ?? 0]),
  ) as Record<TerrainMaterialId, number>;
  return Object.freeze({
    weights: Object.freeze(weights),
    color: Object.freeze(evaluateTerrainMaterialColor(input)),
  });
}
