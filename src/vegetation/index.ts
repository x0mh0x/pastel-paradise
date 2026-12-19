export * from './bush';
export * from './decorativeFoliage';
export * from './flower';
export * from './groundPlant';
export * from './stylizedTree';

import { bushAsset } from './bush';
import { decorativeFoliageAsset } from './decorativeFoliage';
import { flowerAsset } from './flower';
import { groundPlantAsset } from './groundPlant';
import { stylizedTreeAsset } from './stylizedTree';
import type { ProceduralAssetRegistry } from '../procedural/ProceduralAssetRegistry';

export const VEGETATION_ASSETS = Object.freeze([
  stylizedTreeAsset,
  bushAsset,
  flowerAsset,
  groundPlantAsset,
  decorativeFoliageAsset,
] as const);

export function registerVegetationAssets(registry: ProceduralAssetRegistry): void {
  registry.register(stylizedTreeAsset);
  registry.register(bushAsset);
  registry.register(flowerAsset);
  registry.register(groundPlantAsset);
  registry.register(decorativeFoliageAsset);
}
