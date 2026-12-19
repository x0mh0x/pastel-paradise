import type { ProceduralAsset } from './defineProceduralAsset';

/**
 * Catalog of registered generators. Gameplay and world code request assets by
 * stable kind strings instead of importing concrete builder modules directly.
 */
export class ProceduralAssetRegistry {
  private readonly assets = new Map<string, ProceduralAsset<object>>();

  register<TConfig extends object>(asset: ProceduralAsset<TConfig>): void {
    if (this.assets.has(asset.kind)) {
      throw new Error(`Procedural asset kind "${asset.kind}" is already registered.`);
    }
    this.assets.set(asset.kind, asset as unknown as ProceduralAsset<object>);
  }

  get<TConfig extends object>(kind: string): ProceduralAsset<TConfig> {
    const asset = this.assets.get(kind);
    if (!asset) {
      throw new Error(`Procedural asset kind "${kind}" is not registered.`);
    }
    return asset as unknown as ProceduralAsset<TConfig>;
  }

  has(kind: string): boolean {
    return this.assets.has(kind);
  }

  list(): readonly string[] {
    return [...this.assets.keys()].sort();
  }
}
