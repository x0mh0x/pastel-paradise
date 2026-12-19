import { Box3, Group, Mesh } from 'three';
import { DisposalRegistry } from '../core/DisposalRegistry';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { SeededRandom, type RandomSource } from '../utilities/SeededRandom';

export interface ProceduralBuildContext {
  readonly random: RandomSource;
  readonly materials: MaterialLibrary;
  readonly resources: DisposalRegistry;
}

export interface ProceduralAssetMetadata {
  readonly id: string;
  readonly kind: string;
  readonly displayName: string;
  readonly seed: string;
  readonly revision: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly meshCount: number;
  readonly materialCount: number;
  readonly geometryCount: number;
  readonly tags: readonly string[];
}

export interface ProceduralAssetInstance {
  readonly root: Group;
  readonly bounds: Box3;
  readonly metadata: ProceduralAssetMetadata;
  dispose(): void;
}

export interface AssetBuildOptions {
  seed?: string;
  /** Optional world-owned services for cross-asset material/resource reuse. */
  materials?: MaterialLibrary;
  resources?: DisposalRegistry;
}

export interface ProceduralAsset<TConfig extends object> {
  readonly kind: string;
  readonly displayName: string;
  readonly revision: number;
  readonly tags: readonly string[];
  readonly defaultConfig: Readonly<TConfig>;
  create(overrides?: Partial<TConfig>, options?: AssetBuildOptions): ProceduralAssetInstance;
}

export interface DefineProceduralAssetOptions<TConfig extends object> {
  kind: string;
  displayName: string;
  revision?: number;
  tags?: readonly string[];
  defaultConfig: Readonly<TConfig>;
  build(config: Readonly<TConfig>, context: ProceduralBuildContext): Group;
}

/**
 * Turns a pure builder function into a self-describing, deterministic,
 * disposable procedural asset. Builders own geometry; the returned instance
 * owns its generated materials and resource lifetimes.
 */
export function defineProceduralAsset<TConfig extends object>(
  definition: DefineProceduralAssetOptions<TConfig>,
): ProceduralAsset<TConfig> {
  const revision = definition.revision ?? 1;
  const tags = Object.freeze([...(definition.tags ?? [])]);

  return {
    kind: definition.kind,
    displayName: definition.displayName,
    revision,
    tags,
    defaultConfig: Object.freeze({ ...definition.defaultConfig }),
    create(overrides: Partial<TConfig> = {}, options: AssetBuildOptions = {}): ProceduralAssetInstance {
      const config = Object.freeze({ ...definition.defaultConfig, ...overrides }) as Readonly<TConfig>;
      const seed = options.seed ?? `${definition.kind}@r${revision}`;
      const ownsResources = !options.resources;
      const ownsMaterials = !options.materials;
      const resources = options.resources ?? new DisposalRegistry();
      const materials = options.materials ?? new MaterialLibrary();
      const context: ProceduralBuildContext = {
        random: new SeededRandom(seed),
        materials,
        resources,
      };

      let root: Group;
      try {
        root = definition.build(config, context);
        root.updateMatrixWorld(true);
      } catch (error) {
        if (ownsResources) resources.dispose();
        if (ownsMaterials) materials.dispose();
        throw error;
      }

      const stats = collectGeometryStats(root);
      const bounds = new Box3().setFromObject(root, true);
      const metadata: ProceduralAssetMetadata = Object.freeze({
        id: `${definition.kind}:${seed}`,
        kind: definition.kind,
        displayName: definition.displayName,
        seed,
        revision,
        vertexCount: stats.vertexCount,
        triangleCount: stats.triangleCount,
        meshCount: stats.meshCount,
        materialCount: stats.materialCount,
        geometryCount: stats.geometryCount,
        tags,
      });

      let disposed = false;
      return {
        root,
        bounds,
        metadata,
        dispose(): void {
          if (disposed) return;
          disposed = true;
          if (ownsResources) resources.dispose();
          if (ownsMaterials) materials.dispose();
          root.removeFromParent();
        },
      };
    },
  };
}

function collectGeometryStats(root: Group): {
  vertexCount: number;
  triangleCount: number;
  meshCount: number;
  materialCount: number;
  geometryCount: number;
} {
  let vertexCount = 0;
  let triangleCount = 0;
  let meshCount = 0;
  const geometries = new Set<string>();
  const materials = new Set<string>();

  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    meshCount += 1;
    geometries.add(object.geometry.uuid);
    if (Array.isArray(object.material)) {
      for (const material of object.material) materials.add(material.uuid);
    } else {
      materials.add(object.material.uuid);
    }
    const position = object.geometry.getAttribute('position');
    if (!position) return;
    vertexCount += position.count;
    const index = object.geometry.getIndex();
    triangleCount += Math.round((index ? index.count : position.count) / 3);
  });

  return {
    vertexCount,
    triangleCount,
    meshCount,
    materialCount: materials.size,
    geometryCount: geometries.size,
  };
}
