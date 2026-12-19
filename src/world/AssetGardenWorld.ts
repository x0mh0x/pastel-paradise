import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Scene,
  Vector3,
} from 'three';
import { cozyCottageAsset } from '../buildings/cozyCottage';
import { gardenGreenhouseAsset } from '../buildings/gardenGreenhouse';
import { gardenShelterAsset } from '../buildings/gardenShelter';
import { smallShopAsset } from '../buildings/smallShop';
import { DisposalRegistry } from '../core/DisposalRegistry';
import type { WorldRuntime } from '../core/WorldRuntime';
import { createMatrix, createRoundedFootprintGeometry } from '../geometry';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { MATERIAL_PRESET_NAMES } from '../materials/presets';
import { MeshComposer } from '../procedural/MeshComposer';
import type {
  ProceduralAsset,
  ProceduralAssetInstance,
} from '../procedural/defineProceduralAsset';
import { geometryStudyAsset, GEOMETRY_STUDY_LABELS } from '../procedural/exhibits/geometryStudy';
import { materialSamplesAsset } from '../procedural/exhibits/materialSamples';
import { validateAssetInstance } from '../procedural/validateAsset';
import type { FrameInfo } from '../rendering/RenderLoop';
import { BUSH_PALETTES, bushAsset } from '../vegetation/bush';
import { decorativeFoliageAsset, FOLIAGE_PALETTES } from '../vegetation/decorativeFoliage';
import { FLOWER_PALETTES, flowerAsset } from '../vegetation/flower';
import { GROUND_PLANT_PALETTES, groundPlantAsset } from '../vegetation/groundPlant';
import { stylizedTreeAsset, TREE_PALETTES } from '../vegetation/stylizedTree';
import type {
  GardenAssetCategory,
  GardenAssetRecord,
  GardenBounds,
  GardenGenerationStatus,
  GardenSnapshot,
} from './gardenTypes';

export const DEFAULT_GARDEN_SEED = 'pastel-paradise:m1:garden-01';

interface Placement<TConfig extends object> {
  asset: ProceduralAsset<TConfig>;
  label: string;
  category: GardenAssetCategory;
  seedKey: string;
  overrides?: Partial<TConfig>;
  position: readonly [number, number, number];
  rotationY?: number;
  scale?: number;
}

/**
 * M1 developer-facing validation garden. It composes every production
 * generator family on a diagnostic stage using shared material and resource
 * services. Regeneration tears down all generated GPU resources before
 * rebuilding from the new deterministic seed.
 */
export class AssetGardenWorld implements WorldRuntime {
  readonly scene = new Scene();

  private readonly stageRoot = new Group();
  private readonly assetsRoot = new Group();
  private readonly stageResources = new DisposalRegistry();
  private readonly stageMaterials = new MaterialLibrary();
  private materials = new MaterialLibrary();
  private resources = new DisposalRegistry();
  private instances: ProceduralAssetInstance[] = [];
  private groundY = 0.52;
  private revision = 0;
  private snapshot: GardenSnapshot;
  private disposed = false;

  constructor(seed = DEFAULT_GARDEN_SEED) {
    this.scene.name = 'PastelParadise.AssetValidationGarden';
    this.stageRoot.name = 'GardenStage';
    this.assetsRoot.name = 'GeneratedAssets';
    this.scene.add(this.stageRoot, this.assetsRoot);
    this.addLighting();
    this.buildStage();
    this.snapshot = this.regenerate(seed);
  }

  getSnapshot(): GardenSnapshot {
    return this.snapshot;
  }

  update(_frame: FrameInfo): void {
    // The validation garden is deliberately static; live telemetry proves the
    // render loop while artists inspect deterministic silhouettes and materials.
  }

  regenerate(seed: string): GardenSnapshot {
    if (this.disposed) throw new Error('Cannot regenerate a disposed AssetGardenWorld.');
    const normalized = seed.trim();
    if (normalized.length < 1 || normalized.length > 96) {
      throw new RangeError('Garden seed must contain between 1 and 96 characters.');
    }
    this.disposeGeneration();
    this.materials = new MaterialLibrary();
    this.resources = new DisposalRegistry();
    this.revision += 1;
    const started = performance.now();
    this.buildGarden(normalized);
    const totalGenerationMs = Number((performance.now() - started).toFixed(2));
    this.snapshot = this.createSnapshot(normalized, totalGenerationMs);
    return this.snapshot;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeGeneration();
    this.stageResources.dispose();
    this.stageMaterials.dispose();
    this.scene.clear();
  }

  private disposeGeneration(): void {
    for (const instance of this.instances) instance.dispose();
    this.instances = [];
    this.resources.dispose();
    this.materials.dispose();
    this.assetsRoot.clear();
    this.pendingRecords = [];
  }

  private addLighting(): void {
    const sky = new HemisphereLight('#fff4fb', '#8fd4c6', 1.22);
    sky.name = 'Garden.Light.Hemisphere';
    sky.position.set(0, 8, 0);
    this.scene.add(sky);

    const key = new DirectionalLight('#fff3df', 2.45);
    key.name = 'Garden.Light.Key';
    key.position.set(-7, 14, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 42;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.028;
    key.shadow.radius = 3.5;
    this.scene.add(key, key.target);

    const coolFill = new DirectionalLight('#cbdcff', 0.58);
    coolFill.name = 'Garden.Light.CoolFill';
    coolFill.position.set(9, 7, 5);
    this.scene.add(coolFill);

    const roseRim = new DirectionalLight('#ffd4e8', 0.46);
    roseRim.name = 'Garden.Light.RoseRim';
    roseRim.position.set(-4, 6, -8);
    this.scene.add(roseRim);
  }

  private buildStage(): void {
    const composer = new MeshComposer(this.stageResources);
    const baseMaterial = this.stageMaterials.getPreset('stage.base', 'stone', {
      color: '#c8c1e4',
      roughness: 0.72,
      clearcoat: 0.08,
    });
    const lawnMaterial = this.stageMaterials.getPreset('stage.lawn', 'paintedWood', {
      color: '#a9dfb8',
      roughness: 0.72,
      clearcoat: 0.05,
      sheen: 0.32,
      sheenColor: '#e9fff0',
      sheenRoughness: 0.62,
    });
    const pathMaterial = this.stageMaterials.getPreset('stage.path', 'stone', {
      color: '#f5e1d2',
      roughness: 0.74,
      clearcoat: 0.05,
    });

    const base = createRoundedFootprintGeometry({
      width: 19.2,
      depth: 11.4,
      height: 0.42,
      exponent: 3.9,
      segments: 72,
      bevel: 0.15,
    });
    composer.add(base, baseMaterial);

    const lawn = createRoundedFootprintGeometry({
      width: 18.5,
      depth: 10.7,
      height: 0.17,
      exponent: 3.9,
      segments: 72,
      bevel: 0.11,
    });
    lawn.computeBoundingBox();
    const lawnTop = lawn.boundingBox?.max.y ?? 0.19;
    const lawnY = 0.35;
    composer.add(lawn, lawnMaterial, createMatrix({ position: [0, lawnY, 0] }));
    this.groundY = lawnY + lawnTop - 0.01;

    const court = createRoundedFootprintGeometry({
      width: 7.2,
      depth: 2.15,
      height: 0.035,
      exponent: 2.45,
      segments: 64,
      bevel: 0.022,
    });
    composer.add(court, pathMaterial, createMatrix({ position: [0, this.groundY - 0.018, 4.3] }));

    const centerMedallion = createRoundedFootprintGeometry({
      width: 2.45,
      depth: 2.45,
      height: 0.03,
      exponent: 2.05,
      segments: 56,
      bevel: 0.018,
    });
    composer.add(centerMedallion, pathMaterial, createMatrix({ position: [0.05, this.groundY - 0.014, 1.35] }));

    const stage = composer.build('GardenStage');
    this.stageRoot.add(stage);
  }

  private buildGarden(seed: string): void {
    const y = this.groundY;

    // ---- Buildings -------------------------------------------------------
    this.place(seed, {
      asset: cozyCottageAsset,
      label: 'Rosewood Cottage',
      category: 'building',
      seedKey: 'cozy-cottage',
      position: [-5.0, y, -1.65],
      rotationY: 0.25,
    });
    this.place(seed, {
      asset: smallShopAsset,
      label: 'Petal & Parcel Shop',
      category: 'building',
      seedKey: 'small-shop',
      position: [3.85, y, -1.75],
      rotationY: -0.24,
    });
    this.place(seed, {
      asset: gardenGreenhouseAsset,
      label: 'Dewglass Greenhouse',
      category: 'building',
      seedKey: 'garden-greenhouse',
      position: [-4.75, y, 2.05],
      rotationY: 0.17,
    });
    this.place(seed, {
      asset: gardenShelterAsset,
      label: 'Lilac Garden Shelter',
      category: 'building',
      seedKey: 'garden-shelter',
      position: [5.4, y, 2.28],
      rotationY: -0.12,
    });

    // ---- Trees -----------------------------------------------------------
    this.place(seed, {
      asset: stylizedTreeAsset,
      label: 'Blossom Pom Tree',
      category: 'tree',
      seedKey: 'tree-blossom',
      overrides: {
        style: 'blossom',
        palette: TREE_PALETTES.blossom,
        height: 3.55,
        canopyRadius: 1.18,
        blossomDensity: 0.58,
        maxPuffs: 16,
      },
      position: [-8.05, y, -1.05],
      rotationY: 0.45,
    });
    this.place(seed, {
      asset: stylizedTreeAsset,
      label: 'Cloudberry Tree',
      category: 'tree',
      seedKey: 'tree-cloudberry',
      overrides: {
        style: 'cloud',
        palette: TREE_PALETTES.mint,
        height: 3.35,
        canopyRadius: 1.15,
        blossomDensity: 0.36,
        maxPuffs: 16,
      },
      position: [7.95, y, -1.35],
      rotationY: 1.2,
    });
    this.place(seed, {
      asset: stylizedTreeAsset,
      label: 'Apricot Lantern Tree',
      category: 'tree',
      seedKey: 'tree-apricot',
      overrides: {
        style: 'pom',
        palette: TREE_PALETTES.apricot,
        height: 3.05,
        canopyRadius: 1.04,
        blossomDensity: 0.5,
        maxPuffs: 15,
      },
      position: [0, y, -3.55],
      rotationY: 2.1,
    });

    // ---- Bushes ----------------------------------------------------------
    this.place(seed, {
      asset: bushAsset,
      label: 'Berry Pom Bush',
      category: 'bush',
      seedKey: 'bush-berry',
      overrides: {
        style: 'berry',
        palette: BUSH_PALETTES.berry,
        radius: 0.78,
        height: 0.88,
        puffCount: 7,
        stems: 4,
        accentDensity: 0.65,
      },
      position: [7.25, y, -0.28],
      rotationY: 0.4,
    });
    this.place(seed, {
      asset: bushAsset,
      label: 'Lilac Cloud Bush',
      category: 'bush',
      seedKey: 'bush-lilac',
      overrides: {
        style: 'pom',
        palette: BUSH_PALETTES.lilac,
        radius: 0.72,
        height: 0.82,
        puffCount: 6,
        stems: 4,
        accentDensity: 0.5,
      },
      position: [-7.05, y, 1.22],
      rotationY: 1.3,
    });
    this.place(seed, {
      asset: bushAsset,
      label: 'Meadow Leaf Bush',
      category: 'bush',
      seedKey: 'bush-meadow',
      overrides: {
        style: 'leafy',
        palette: BUSH_PALETTES.meadow,
        radius: 0.62,
        height: 0.68,
        puffCount: 5,
        stems: 3,
        accentDensity: 0.35,
      },
      position: [-1.15, y, -3.15],
      rotationY: 2.2,
    });
    this.place(seed, {
      asset: bushAsset,
      label: 'Rose Pom Bush',
      category: 'bush',
      seedKey: 'bush-rose',
      overrides: {
        style: 'pom',
        palette: BUSH_PALETTES.mintRose,
        radius: 0.58,
        height: 0.68,
        puffCount: 5,
        stems: 3,
        accentDensity: 0.58,
      },
      position: [-2.15, y, 2.18],
      rotationY: 0.8,
    });

    // ---- Flowers ---------------------------------------------------------
    this.place(seed, {
      asset: flowerAsset,
      label: 'Rose Dawn Daisy',
      category: 'flower',
      seedKey: 'flower-rose-daisy',
      overrides: {
        style: 'daisy',
        height: 0.74,
        bloomRadius: 0.34,
        petalCount: 10,
        leafCount: 3,
        palette: FLOWER_PALETTES.rose,
      },
      position: [-1.45, y, 3.35],
      rotationY: 0.3,
    });
    this.place(seed, {
      asset: flowerAsset,
      label: 'Lavender Tulip',
      category: 'flower',
      seedKey: 'flower-lavender-tulip',
      overrides: {
        style: 'tulip',
        height: 0.7,
        bloomRadius: 0.3,
        petalCount: 8,
        leafCount: 3,
        palette: FLOWER_PALETTES.lavender,
      },
      position: [-0.72, y, 3.55],
      rotationY: 1.1,
    });
    this.place(seed, {
      asset: flowerAsset,
      label: 'Butter Pom Dahlia',
      category: 'flower',
      seedKey: 'flower-butter-pom',
      overrides: {
        style: 'pom',
        height: 0.64,
        bloomRadius: 0.31,
        petalCount: 12,
        leafCount: 2,
        palette: FLOWER_PALETTES.butter,
      },
      position: [0.02, y, 3.22],
      rotationY: 2.0,
    });
    this.place(seed, {
      asset: flowerAsset,
      label: 'Coral Story Daisy',
      category: 'flower',
      seedKey: 'flower-coral-daisy',
      overrides: {
        style: 'daisy',
        height: 0.68,
        bloomRadius: 0.32,
        petalCount: 11,
        leafCount: 3,
        palette: FLOWER_PALETTES.coral,
      },
      position: [0.74, y, 3.5],
      rotationY: 0.8,
    });
    this.place(seed, {
      asset: flowerAsset,
      label: 'Cloudbell Tulip',
      category: 'flower',
      seedKey: 'flower-cloud-tulip',
      overrides: {
        style: 'tulip',
        height: 0.76,
        bloomRadius: 0.31,
        petalCount: 8,
        leafCount: 3,
        palette: FLOWER_PALETTES.cloud,
      },
      position: [1.42, y, 3.18],
      rotationY: 1.7,
    });

    // ---- Ground plants ---------------------------------------------------
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Orchard Grass Tuft',
      category: 'ground-plant',
      seedKey: 'grass-orchard',
      overrides: {
        style: 'grass',
        height: 0.48,
        radius: 0.42,
        bladeCount: 15,
        palette: GROUND_PLANT_PALETTES.grass,
      },
      position: [1.18, y, -3.15],
      rotationY: 0.5,
    });
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Blossom Tree Grass',
      category: 'ground-plant',
      seedKey: 'grass-blossom',
      overrides: {
        style: 'grass',
        height: 0.4,
        radius: 0.38,
        bladeCount: 13,
        palette: GROUND_PLANT_PALETTES.grass,
      },
      position: [-7.15, y, -0.48],
      rotationY: 1.2,
    });
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Meadow Fern',
      category: 'ground-plant',
      seedKey: 'fern-meadow',
      overrides: {
        style: 'fern',
        height: 0.55,
        radius: 0.55,
        bladeCount: 8,
        palette: GROUND_PLANT_PALETTES.fern,
      },
      position: [-8.32, y, 2.72],
      rotationY: 0.4,
    });
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Blue Fern',
      category: 'ground-plant',
      seedKey: 'fern-blue',
      overrides: {
        style: 'fern',
        height: 0.5,
        radius: 0.5,
        bladeCount: 7,
        palette: GROUND_PLANT_PALETTES.bluefern,
      },
      position: [8.25, y, 1.25],
      rotationY: 1.6,
    });
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Court Grass · Left',
      category: 'ground-plant',
      seedKey: 'grass-court-left',
      overrides: {
        style: 'grass',
        height: 0.42,
        radius: 0.38,
        bladeCount: 14,
        palette: GROUND_PLANT_PALETTES.grass,
      },
      position: [-2.38, y, 3.22],
      rotationY: 2.1,
    });
    this.place(seed, {
      asset: groundPlantAsset,
      label: 'Court Grass · Right',
      category: 'ground-plant',
      seedKey: 'grass-court-right',
      overrides: {
        style: 'grass',
        height: 0.4,
        radius: 0.36,
        bladeCount: 14,
        palette: GROUND_PLANT_PALETTES.grass,
      },
      position: [2.38, y, 3.18],
      rotationY: 0.9,
    });

    // ---- Decorative foliage ---------------------------------------------
    this.place(seed, {
      asset: decorativeFoliageAsset,
      label: 'Rose Ribbon Palm',
      category: 'decorative-foliage',
      seedKey: 'foliage-rose-palm',
      overrides: {
        style: 'ribbon-palm',
        potRadius: 0.42,
        potHeight: 0.5,
        frondCount: 9,
        height: 1.02,
        leafWidth: 0.125,
        palette: FOLIAGE_PALETTES.roseMint,
      },
      position: [-7.45, y, 3.45],
      rotationY: 0.35,
    });
    this.place(seed, {
      asset: decorativeFoliageAsset,
      label: 'Sky Hosta',
      category: 'decorative-foliage',
      seedKey: 'foliage-sky-hosta',
      overrides: {
        style: 'hosta',
        potRadius: 0.42,
        potHeight: 0.48,
        frondCount: 11,
        height: 0.76,
        leafWidth: 0.17,
        palette: FOLIAGE_PALETTES.skyBlue,
      },
      position: [7.78, y, 3.7],
      rotationY: 1.1,
    });

    // ---- Validation exhibits --------------------------------------------
    this.place(seed, {
      asset: materialSamplesAsset,
      label: 'Material Sample Library',
      category: 'material-study',
      seedKey: 'material-samples',
      position: [-1.72, y, 4.4],
      rotationY: 0.012,
      scale: 1.08,
    });
    this.place(seed, {
      asset: geometryStudyAsset,
      label: 'Geometry Study Tray',
      category: 'geometry-study',
      seedKey: 'geometry-study',
      position: [1.72, y, 4.4],
      rotationY: -0.012,
      scale: 1.05,
    });
  }

  private place<TConfig extends object>(gardenSeed: string, placement: Placement<TConfig>): void {
    const started = performance.now();
    try {
      const instance = placement.asset.create(placement.overrides, {
        seed: `${gardenSeed}:${placement.seedKey}`,
        materials: this.materials,
        resources: this.resources,
      });
      instance.root.name = `${placement.category}.${placement.seedKey}`;
      instance.root.position.set(...placement.position);
      instance.root.rotation.y = placement.rotationY ?? 0;
      if (placement.scale !== undefined) instance.root.scale.setScalar(placement.scale);
      this.assetsRoot.add(instance.root);
      this.instances.push(instance);

      const validation = validateAssetInstance(instance);
      const generationMs = Number((performance.now() - started).toFixed(2));
      const bounds = toGardenBounds(instance);
      const status: GardenGenerationStatus = validation.valid ? 'ready' : 'invalid';
      const record: GardenAssetRecord = Object.freeze({
        id: placement.seedKey,
        label: placement.label,
        category: placement.category,
        generator: instance.metadata.kind,
        seed: instance.metadata.seed,
        meshCount: instance.metadata.meshCount,
        triangleCount: instance.metadata.triangleCount,
        vertexCount: instance.metadata.vertexCount,
        materialCount: instance.metadata.materialCount,
        geometryCount: instance.metadata.geometryCount,
        bounds,
        generationStatus: status,
        issues: Object.freeze(validation.issues.map((issue) => `${issue.mesh}: ${issue.issue}`)),
        generationMs,
      });
      this.pendingRecords.push(record);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const generationMs = Number((performance.now() - started).toFixed(2));
      const record: GardenAssetRecord = Object.freeze({
        id: placement.seedKey,
        label: placement.label,
        category: placement.category,
        generator: placement.asset.kind,
        seed: `${gardenSeed}:${placement.seedKey}`,
        meshCount: 0,
        triangleCount: 0,
        vertexCount: 0,
        materialCount: 0,
        geometryCount: 0,
        bounds: Object.freeze({
          min: Object.freeze([0, 0, 0] as [number, number, number]),
          max: Object.freeze([0, 0, 0] as [number, number, number]),
          size: Object.freeze([0, 0, 0] as [number, number, number]),
        }),
        generationStatus: 'error',
        issues: Object.freeze([message]),
        generationMs,
      });
      this.pendingRecords.push(record);
    }
  }

  private pendingRecords: GardenAssetRecord[] = [];

  private createSnapshot(seed: string, totalGenerationMs: number): GardenSnapshot {
    const assets = Object.freeze([...this.pendingRecords]);
    this.pendingRecords = [];
    const totalMeshes = assets.reduce((sum, asset) => sum + asset.meshCount, 0);
    const totalTriangles = assets.reduce((sum, asset) => sum + asset.triangleCount, 0);
    const totalVertices = assets.reduce((sum, asset) => sum + asset.vertexCount, 0);
    return Object.freeze({
      seed,
      revision: this.revision,
      totalGenerationMs,
      assets,
      totalMeshes,
      totalTriangles,
      totalVertices,
      totalMaterialKeys: this.materials.size,
      totalGeometryCount: this.resources.size,
      materialPresets: Object.freeze(MATERIAL_PRESET_NAMES),
      geometryExamples: Object.freeze([...GEOMETRY_STUDY_LABELS]),
    });
  }
}

function toGardenBounds(instance: ProceduralAssetInstance): GardenBounds {
  const { min, max } = instance.bounds;
  const size = instance.bounds.getSize(new Vector3());
  return Object.freeze({
    min: Object.freeze([min.x, min.y, min.z] as [number, number, number]),
    max: Object.freeze([max.x, max.y, max.z] as [number, number, number]),
    size: Object.freeze([size.x, size.y, size.z] as [number, number, number]),
  });
}
