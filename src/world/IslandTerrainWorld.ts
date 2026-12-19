import { DirectionalLight, Group, HemisphereLight, Mesh, Scene } from 'three';
import type { IslandViewId } from '../camera/IslandShowcaseCamera';
import { generateBiomeDressing } from '../biomes/BiomeGenerator';
import type { BiomeDensityPreset, BiomeGenerationHandle } from '../biomes/biomeTypes';
import { DisposalRegistry } from '../core/DisposalRegistry';
import type { WorldRuntime } from '../core/WorldRuntime';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import type { FrameInfo } from '../rendering/RenderLoop';
import { IslandWater } from '../terrain/IslandWater';
import { createRegionOverlay, type RegionOverlay } from '../terrain/RegionOverlay';
import { generateIslandTerrain } from '../terrain/TerrainGenerator';
import { ISLAND_REGION_LIST } from '../terrain/regions';
import { DEFAULT_ISLAND_SEED, resolveTerrainConfig } from '../terrain/terrainConfig';
import type { TerrainHeightfield } from '../terrain/TerrainHeightfield';
import type { IslandRegionSnapshot, IslandSnapshot } from './islandTypes';

export interface IslandTerrainWorldOptions {
  readonly seed?: string;
  readonly reducedMotion?: boolean;
  readonly biomeDensity?: BiomeDensityPreset;
}

/**
 * Isolated M4.1 island terrain showcase. Terrain is generated once per seed;
 * per-frame work is limited to advancing the lightweight water shader time.
 */
export class IslandTerrainWorld implements WorldRuntime {
  readonly scene = new Scene();

  private readonly islandRoot = new Group();
  private materials = new MaterialLibrary();
  private resources = new DisposalRegistry();
  private biomeMaterials = new MaterialLibrary();
  private biomeResources = new DisposalRegistry();
  private water: IslandWater | null = null;
  private overlay: RegionOverlay | null = null;
  private biome: BiomeGenerationHandle | null = null;
  private heightfield: TerrainHeightfield | null = null;
  private biomeDensity: BiomeDensityPreset;
  private biomeVisible = true;
  private vegetationVisible = true;
  private naturalDecorationVisible = true;
  private revision = 0;
  private snapshot: IslandSnapshot;
  private disposed = false;

  constructor(private readonly options: IslandTerrainWorldOptions = {}) {
    this.biomeDensity = options.biomeDensity ?? 'balanced';
    this.scene.name = 'PastelParadise.IslandTerrainShowcase';
    this.islandRoot.name = 'Island.Showcase';
    this.scene.add(this.islandRoot);
    this.addLighting();
    this.snapshot = this.build(this.options.seed ?? DEFAULT_ISLAND_SEED);
  }

  getSnapshot(): IslandSnapshot {
    return this.snapshot;
  }

  update(frame: FrameInfo): void {
    if (this.disposed) return;
    this.water?.setTime(this.options.reducedMotion ? 0 : frame.elapsedSeconds);
  }

  setView(view: IslandViewId): IslandSnapshot {
    this.assertNotDisposed();
    this.snapshot = Object.freeze({ ...this.snapshot, activeView: view });
    return this.snapshot;
  }

  setRegionOverlayVisible(visible: boolean): IslandSnapshot {
    this.assertNotDisposed();
    if (this.overlay) this.overlay.root.visible = visible;
    this.snapshot = Object.freeze({ ...this.snapshot, regionOverlayVisible: visible });
    return this.snapshot;
  }

  setBiomeVisibility(visible: boolean): IslandSnapshot {
    this.assertNotDisposed();
    this.biomeVisible = visible;
    if (this.biome) this.biome.root.visible = visible;
    return this.refreshBiomeSnapshot();
  }

  setVegetationVisibility(visible: boolean): IslandSnapshot {
    this.assertNotDisposed();
    this.vegetationVisible = visible;
    if (this.biome) this.biome.vegetationRoot.visible = visible;
    return this.refreshBiomeSnapshot();
  }

  setNaturalDecorationVisibility(visible: boolean): IslandSnapshot {
    this.assertNotDisposed();
    this.naturalDecorationVisible = visible;
    if (this.biome) this.biome.decorationRoot.visible = visible;
    return this.refreshBiomeSnapshot();
  }

  setBiomeDensity(preset: BiomeDensityPreset): IslandSnapshot {
    this.assertNotDisposed();
    if (!['light', 'balanced', 'lush'].includes(preset)) {
      throw new RangeError(`Unknown biome density preset: ${preset}`);
    }
    if (!this.heightfield) throw new Error('Island heightfield is unavailable.');
    this.biomeDensity = preset;
    this.disposeBiome();
    this.biomeMaterials = new MaterialLibrary();
    this.biomeResources = new DisposalRegistry();
    this.buildBiome();
    return this.refreshBiomeSnapshot();
  }

  regenerate(seed: string): IslandSnapshot {
    this.assertNotDisposed();
    const normalized = seed.trim();
    // Validate before touching the current island so invalid input is non-destructive.
    resolveTerrainConfig({ seed: normalized });
    this.disposeGeneration();
    this.materials = new MaterialLibrary();
    this.resources = new DisposalRegistry();
    this.biomeMaterials = new MaterialLibrary();
    this.biomeResources = new DisposalRegistry();
    this.revision += 1;
    this.snapshot = this.build(normalized);
    return this.snapshot;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeGeneration();
    this.scene.clear();
  }

  private disposeGeneration(): void {
    this.disposeBiome();
    this.heightfield = null;
    this.water = null;
    this.overlay = null;
    this.resources.dispose();
    this.materials.dispose();
    this.islandRoot.clear();
  }

  private build(seed: string): IslandSnapshot {
    const started = performance.now();
    const config = resolveTerrainConfig({ seed });
    const generated = generateIslandTerrain({ seed: config.seed });
    this.heightfield = generated.heightfield;
    this.resources.track(generated.geometry);
    const terrainMaterial = this.materials.getStandard('terrain.island', {
      color: '#ffffff',
      roughness: 0.88,
      metalness: 0,
      vertexColors: true,
    });
    const terrainMesh = new Mesh(generated.geometry, terrainMaterial);
    terrainMesh.name = 'Island.Terrain';
    terrainMesh.castShadow = false;
    terrainMesh.receiveShadow = false;

    const water = new IslandWater(config, generated.heightfield, this.resources);
    const overlay = createRegionOverlay(ISLAND_REGION_LIST, generated.heightfield, this.resources);
    overlay.root.visible = false;
    this.water = water;
    this.overlay = overlay;
    this.islandRoot.add(terrainMesh, water.root, overlay.root);
    this.revision = Math.max(this.revision, 1);
    this.buildBiome();

    const generationMs = Number((performance.now() - started).toFixed(2));
    const waterMemoryBytes =
      water.vertexCount * (3 + 2 + 1) * Float32Array.BYTES_PER_ELEMENT +
      water.triangleCount * 3 * Uint32Array.BYTES_PER_ELEMENT;
    const regions: readonly IslandRegionSnapshot[] = Object.freeze(
      ISLAND_REGION_LIST.map((definition) =>
        Object.freeze({
          id: definition.id,
          displayName: definition.displayName,
          terrainIdentity: definition.terrainIdentity,
          description: definition.description,
          center: definition.center,
          radius: definition.radius,
          bounds: definition.bounds,
          elevation: definition.elevation,
          materialProfile: definition.materialProfile,
          overlayColor: definition.overlayColor,
          recommendedView: definition.recommendedView,
        }),
      ),
    );

    const biome = this.biome;
    if (!biome) throw new Error('Biome dressing failed to generate.');
    const biomeSnapshot = this.biomeSnapshot(biome);
    return Object.freeze({
      name: 'Aurora Isle — Procedural Island Foundation',
      seed: config.seed,
      revision: this.revision,
      status: 'ready',
      generationMs,
      terrainGenerationMs: generated.stats.generationMs,
      width: generated.stats.width,
      depth: generated.stats.depth,
      resolution: generated.stats.resolution,
      seaLevel: generated.stats.seaLevel,
      minHeight: generated.stats.minHeight,
      maxHeight: generated.stats.maxHeight,
      vertexCount: generated.stats.vertexCount,
      triangleCount: generated.stats.triangleCount,
      waterVertexCount: water.vertexCount,
      waterTriangleCount: water.triangleCount,
      sceneTriangleCount: generated.stats.triangleCount + water.triangleCount,
      terrainMeshCount: generated.stats.terrainMeshCount,
      waterMeshCount: generated.stats.waterMeshCount,
      meshCount: generated.stats.meshCount,
      materialFamilyCount: generated.stats.materialFamilyCount,
      renderMaterialCount: generated.stats.renderMaterialCount,
      estimatedMemoryBytes: generated.stats.estimatedMemoryBytes + waterMemoryBytes,
      regions,
      activeView: this.snapshot?.activeView ?? 'three-quarter',
      regionOverlayVisible: false,
      regionOverlayRingCount: overlay.ringCount,
      regionOverlayLabelCount: overlay.labelCount,
      biome: biomeSnapshot,
      totalSceneTriangleCount: generated.stats.triangleCount + water.triangleCount + biome.stats.triangleCount,
      totalMeshCount: generated.stats.meshCount + biome.stats.drawCalls,
      totalEstimatedMemoryBytes:
        generated.stats.estimatedMemoryBytes + waterMemoryBytes + biome.stats.estimatedMemoryBytes,
    });
  }

  private buildBiome(): void {
    if (!this.heightfield) throw new Error('Cannot build biome dressing without a heightfield.');
    const biome = generateBiomeDressing({
      seed: this.heightfield.config.seed,
      heightfield: this.heightfield,
      materials: this.biomeMaterials,
      resources: this.biomeResources,
      densityPreset: this.biomeDensity,
    });
    biome.root.visible = this.biomeVisible;
    biome.vegetationRoot.visible = this.vegetationVisible;
    biome.decorationRoot.visible = this.naturalDecorationVisible;
    this.biome = biome;
    this.islandRoot.add(biome.root);
  }

  private disposeBiome(): void {
    if (this.biome) {
      this.biome.root.removeFromParent();
      this.biome.dispose();
      this.biome = null;
    }
    this.biomeResources.dispose();
    this.biomeMaterials.dispose();
  }

  private biomeSnapshot(biome: BiomeGenerationHandle): IslandSnapshot['biome'] {
    return Object.freeze({
      ...biome.stats,
      visible: this.biomeVisible,
      vegetationVisible: this.vegetationVisible,
      naturalDecorationVisible: this.naturalDecorationVisible,
    });
  }

  private refreshBiomeSnapshot(): IslandSnapshot {
    if (!this.biome) return this.snapshot;
    this.snapshot = Object.freeze({
      ...this.snapshot,
      biome: this.biomeSnapshot(this.biome),
      totalSceneTriangleCount: this.snapshot.sceneTriangleCount + this.biome.stats.triangleCount,
      totalMeshCount: this.snapshot.meshCount + this.biome.stats.drawCalls,
      totalEstimatedMemoryBytes: this.snapshot.estimatedMemoryBytes + this.biome.stats.estimatedMemoryBytes,
    });
    return this.snapshot;
  }

  private addLighting(): void {
    const sky = new HemisphereLight('#f8fbff', '#75b0a2', 1.16);
    sky.name = 'Island.Light.Hemisphere';
    sky.position.set(0, 80, 0);
    this.scene.add(sky);

    const key = new DirectionalLight('#fff1d7', 2.05);
    key.name = 'Island.Light.Sun';
    key.position.set(-36, 56, 40);
    key.castShadow = false;
    this.scene.add(key, key.target);

  }

  private assertNotDisposed(): void {
    if (this.disposed) throw new Error('Cannot use a disposed IslandTerrainWorld.');
  }
}
