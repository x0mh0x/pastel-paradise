import { REGION_CATALOG, REGION_IDS, type RegionId } from '../data/regions';
import { clamp, smoothstep } from '../utilities/math';
import type { TerrainRegionDefinition } from './types';

function bounds(cx: number, cz: number, radius: number): TerrainRegionDefinition['bounds'] {
  return Object.freeze({
    minX: cx - radius,
    maxX: cx + radius,
    minZ: cz - radius,
    maxZ: cz + radius,
  });
}

function region(
  definition: Omit<TerrainRegionDefinition, 'displayName' | 'description' | 'bounds' | 'falloff'> & {
    readonly falloff?: number;
  },
): TerrainRegionDefinition {
  const catalog = REGION_CATALOG[definition.id];
  return Object.freeze({
    ...definition,
    displayName: catalog.displayName,
    description: catalog.designIntent,
    falloff: definition.falloff ?? 1.1,
    bounds: bounds(definition.center.x, definition.center.z, definition.radius),
    center: Object.freeze({ ...definition.center }),
    elevation: Object.freeze({ ...definition.elevation }),
    materialProfile: Object.freeze({ ...definition.materialProfile }),
    futureContentHooks: Object.freeze([...definition.futureContentHooks]),
  });
}

/**
 * M4.1 geographic foundation for the six planned island regions. These are
 * terrain identities and spatial contracts; buildings, NPCs, quests, and
 * population content remain intentionally out of scope.
 */
export const ISLAND_REGIONS: Readonly<Record<RegionId, TerrainRegionDefinition>> = Object.freeze({
  'welcome-village': region({
    id: 'welcome-village',
    terrainIdentity: 'Sheltered storybook hearth',
    center: { x: 0, z: 0 },
    radius: 12.5,
    falloff: 1.06,
    elevation: { min: 1.15, base: 1.55, max: 2.05 },
    materialProfile: {
      dominant: 'grass',
      secondary: 'meadowGrass',
      accentColor: '#ffd0b3',
    },
    overlayColor: '#ff9fbf',
    recommendedView: 'three-quarter',
    futureContentHooks: ['village-square', 'shop-row', 'wayfinding-board'],
  }),
  'blossom-meadows': region({
    id: 'blossom-meadows',
    terrainIdentity: 'Rolling blossom fields',
    center: { x: -20, z: 1 },
    radius: 15.5,
    falloff: 1.12,
    elevation: { min: 1.55, base: 2.15, max: 5.6 },
    materialProfile: {
      dominant: 'meadowGrass',
      secondary: 'grass',
      accentColor: '#ffd6e8',
    },
    overlayColor: '#ff8fb7',
    recommendedView: 'meadow',
    futureContentHooks: ['flower-fields', 'picnic-clearing', 'pollinator-trail'],
  }),
  'whispering-woods': region({
    id: 'whispering-woods',
    terrainIdentity: 'Gently elevated woodland',
    center: { x: 19, z: -9 },
    radius: 15,
    falloff: 1.1,
    elevation: { min: 3.1, base: 4.05, max: 6.8 },
    materialProfile: {
      dominant: 'forestGround',
      secondary: 'darkSoil',
      accentColor: '#9fd8c4',
    },
    overlayColor: '#54b99a',
    recommendedView: 'materials',
    futureContentHooks: ['canopy-grove', 'firefly-glade', 'foraging-trail'],
  }),
  'coral-coast': region({
    id: 'coral-coast',
    terrainIdentity: 'Sandy crescent cove',
    center: { x: 4, z: 27 },
    radius: 15,
    falloff: 1.08,
    elevation: { min: 0.05, base: 0.3, max: 2.15 },
    materialProfile: {
      dominant: 'sandyBeach',
      secondary: 'grass',
      accentColor: '#aee8f5',
    },
    overlayColor: '#58c8e0',
    recommendedView: 'coastline',
    futureContentHooks: ['tide-pools', 'harbor-pier', 'fisher-hut'],
  }),
  'cloudberry-peaks': region({
    id: 'cloudberry-peaks',
    terrainIdentity: 'Lavender alpine summits',
    center: { x: -8, z: -25 },
    radius: 18,
    falloff: 1.14,
    elevation: { min: 3.4, base: 4.0, max: 17.6 },
    materialProfile: {
      dominant: 'rockyMountain',
      secondary: 'cliff',
      accentColor: '#d9c8ff',
    },
    overlayColor: '#a58ee8',
    recommendedView: 'peaks',
    futureContentHooks: ['lookout-ridge', 'berry-terrace', 'wind-shrine'],
  }),
  'starlight-gardens': region({
    id: 'starlight-gardens',
    terrainIdentity: 'Secluded evening plateau',
    center: { x: 22, z: 12 },
    radius: 11.5,
    falloff: 1.12,
    elevation: { min: 3.25, base: 3.3, max: 7.5 },
    materialProfile: {
      dominant: 'meadowGrass',
      secondary: 'rockyMountain',
      accentColor: '#a9b8ff',
    },
    overlayColor: '#7d8ff0',
    recommendedView: 'plateau',
    futureContentHooks: ['moon-garden', 'wishing-pool', 'rare-bloom-terrace'],
  }),
});

export const ISLAND_REGION_LIST: readonly TerrainRegionDefinition[] = Object.freeze(
  REGION_IDS.map((id) => ISLAND_REGIONS[id]),
);

export const REGION_INDEX: Readonly<Record<RegionId, number>> = Object.freeze(
  Object.fromEntries(REGION_IDS.map((id, index) => [id, index])) as Record<RegionId, number>,
);

export function regionNormalizedDistance(
  definition: TerrainRegionDefinition,
  x: number,
  z: number,
): number {
  return Math.hypot((x - definition.center.x) / definition.radius, (z - definition.center.z) / definition.radius);
}

/**
 * Smooth region influence in [0, 1]. The core remains full strength and the
 * boundary feathers gently so terrain identities never switch on hard lines.
 */
export function regionWeightAt(definition: TerrainRegionDefinition, x: number, z: number): number {
  const distance = regionNormalizedDistance(definition, x, z);
  return 1 - smoothstep(0.42, definition.falloff, distance);
}

export function computeRegionWeights(x: number, z: number, target: Float32Array): Float32Array {
  for (let index = 0; index < ISLAND_REGION_LIST.length; index += 1) {
    const definition = ISLAND_REGION_LIST[index];
    target[index] = definition ? regionWeightAt(definition, x, z) : 0;
  }
  return target;
}

export function regionContains(definition: TerrainRegionDefinition, x: number, z: number): boolean {
  return (
    x >= definition.bounds.minX &&
    x <= definition.bounds.maxX &&
    z >= definition.bounds.minZ &&
    z <= definition.bounds.maxZ &&
    regionNormalizedDistance(definition, x, z) <= definition.falloff
  );
}

export function regionInfluenceStrength(definition: TerrainRegionDefinition): number {
  return clamp(1 - (definition.falloff - 1) * 0.45, 0.85, 1);
}
