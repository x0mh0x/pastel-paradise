export * from './cozyCottage';
export * from './gardenGreenhouse';
export * from './gardenShelter';
export * from './smallShop';

import { cozyCottageAsset } from './cozyCottage';
import { gardenGreenhouseAsset } from './gardenGreenhouse';
import { gardenShelterAsset } from './gardenShelter';
import { smallShopAsset } from './smallShop';
import type { ProceduralAssetRegistry } from '../procedural/ProceduralAssetRegistry';

export const BUILDING_ASSETS = Object.freeze([
  cozyCottageAsset,
  smallShopAsset,
  gardenGreenhouseAsset,
  gardenShelterAsset,
] as const);

export function registerBuildingAssets(registry: ProceduralAssetRegistry): void {
  registry.register(cozyCottageAsset);
  registry.register(smallShopAsset);
  registry.register(gardenGreenhouseAsset);
  registry.register(gardenShelterAsset);
}
