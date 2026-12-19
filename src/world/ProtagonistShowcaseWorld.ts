import { CatmullRomCurve3, DirectionalLight, Group, HemisphereLight, Scene, Vector3 } from 'three';
import {
  PROTAGONIST_SHOWCASE_STAGE_Y,
} from '../camera/ProtagonistStudioCamera';
import { protagonistAsset } from '../characters/protagonist/protagonist';
import { DisposalRegistry } from '../core/DisposalRegistry';
import type { WorldRuntime } from '../core/WorldRuntime';
import {
  createLatheGeometry,
  createMatrix,
  createRoundedFootprintGeometry,
  createSweepGeometry,
} from '../geometry';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { MeshComposer } from '../procedural/MeshComposer';
import type { ProceduralAssetInstance } from '../procedural/defineProceduralAsset';
import { validateAssetInstance } from '../procedural/validateAsset';
import type { FrameInfo } from '../rendering/RenderLoop';
import type { ProtagonistAssetSnapshot, ProtagonistBounds } from './protagonistTypes';

export const DEFAULT_PROTAGONIST_SEED = 'mira-sunwake:m2:v1';

/**
 * Dedicated M2 character atelier. The studio uses neutral warm/cool lighting,
 * a matte floor, a low ivory dais, and a subtle gold rim so the protagonist is
 * easy to inspect from every angle without reusing the M1 garden.
 */
export class ProtagonistShowcaseWorld implements WorldRuntime {
  readonly scene = new Scene();
  readonly snapshot: ProtagonistAssetSnapshot;

  private asset: ProceduralAssetInstance | null = null;
  private readonly stageRoot = new Group();
  private readonly characterRoot = new Group();
  private readonly stageResources = new DisposalRegistry();
  private readonly stageMaterials = new MaterialLibrary();
  private readonly materials = new MaterialLibrary();
  private readonly resources = new DisposalRegistry();
  private disposed = false;

  constructor(seed = DEFAULT_PROTAGONIST_SEED) {
    this.scene.name = 'PastelParadise.ProtagonistAtelier';
    this.stageRoot.name = 'Atelier.Stage';
    this.characterRoot.name = 'Atelier.CharacterSlot';
    this.scene.add(this.stageRoot, this.characterRoot);
    this.addLighting();
    this.buildStage();
    this.snapshot = this.buildCharacter(seed);
  }

  update(_frame: FrameInfo): void {
    // M2 intentionally presents static geometry; animation belongs to M3.
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.asset?.dispose();
    this.characterRoot.clear();
    this.resources.dispose();
    this.materials.dispose();
    this.stageResources.dispose();
    this.stageMaterials.dispose();
    this.scene.clear();
  }

  private addLighting(): void {
    const ambient = new HemisphereLight('#fff7fb', '#e6d3de', 1.12);
    ambient.name = 'Atelier.Light.Hemisphere';
    ambient.position.set(0, 4, 0);
    this.scene.add(ambient);

    const key = new DirectionalLight('#fff0de', 2.48);
    key.name = 'Atelier.Light.Key';
    key.position.set(-3.1, 4.7, 4.6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -2.3;
    key.shadow.camera.right = 2.3;
    key.shadow.camera.top = 2.7;
    key.shadow.camera.bottom = -0.35;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 15;
    key.shadow.bias = -0.00025;
    key.shadow.normalBias = 0.018;
    key.shadow.radius = 3.2;
    this.scene.add(key, key.target);

    const fill = new DirectionalLight('#d4e2ff', 0.34);
    fill.name = 'Atelier.Light.Fill';
    fill.position.set(3.8, 2.5, 3.4);
    this.scene.add(fill);

    const rim = new DirectionalLight('#ffd5e7', 0.72);
    rim.name = 'Atelier.Light.Rim';
    rim.position.set(2.2, 3.5, -4.4);
    this.scene.add(rim);

    const lowWarm = new DirectionalLight('#ffe0c7', 0.32);
    lowWarm.name = 'Atelier.Light.Bounce';
    lowWarm.position.set(-1.5, 0.8, 3.2);
    this.scene.add(lowWarm);
  }

  private buildStage(): void {
    const composer = new MeshComposer(this.stageResources);
    const floorMaterial = this.stageMaterials.getPreset('atelier.floor', 'ceramic', {
      color: '#f8edf1',
      roughness: 0.66,
      clearcoat: 0.14,
      clearcoatRoughness: 0.5,
      sheen: 0.22,
      sheenColor: '#fff8fb',
    });
    const daisMaterial = this.stageMaterials.getPreset('atelier.dais', 'ceramic', {
      color: '#fff7ea',
      roughness: 0.44,
      clearcoat: 0.32,
      clearcoatRoughness: 0.34,
      sheen: 0.2,
      sheenColor: '#ffffff',
    });
    const goldMaterial = this.stageMaterials.getPreset('atelier.rim', 'decorativeMetal', {
      color: '#e8c37e',
      roughness: 0.34,
      metalness: 0.48,
      clearcoat: 0.28,
    });

    const floor = createRoundedFootprintGeometry({
      width: 5.4,
      depth: 5.4,
      height: 0.04,
      exponent: 2.02,
      segments: 96,
      bevel: 0.018,
    });
    composer.add(floor, floorMaterial, createMatrix({ position: [0, -0.022, 0] }), {
      castShadow: false,
      receiveShadow: true,
    });

    const dais = createRoundedFootprintGeometry({
      width: 1.72,
      depth: 1.72,
      height: 0.052,
      exponent: 2.02,
      segments: 88,
      bevel: 0.022,
    });
    dais.computeBoundingBox();
    const daisHeight = dais.boundingBox?.max.y ?? 0.08;
    composer.add(
      dais,
      daisMaterial,
      createMatrix({ position: [0, PROTAGONIST_SHOWCASE_STAGE_Y - daisHeight, 0] }),
      { castShadow: false, receiveShadow: true },
    );

    const ringPoints: Vector3[] = [];
    for (let index = 0; index < 40; index += 1) {
      const angle = (index / 40) * Math.PI * 2;
      ringPoints.push(new Vector3(Math.cos(angle) * 0.79, 0.036, Math.sin(angle) * 0.79));
    }
    const ring = createSweepGeometry(
      new CatmullRomCurve3(ringPoints, true, 'centripetal'),
      { tubularSegments: 96, radialSegments: 8, radius: 0.012, closed: true },
    );
    composer.add(ring, goldMaterial, undefined, { castShadow: false, receiveShadow: false });

    // A slim lathed pedestal under the dais gives it a finished studio edge.
    const foot = createLatheGeometry(
      [
        [0, 0],
        [0.77, 0],
        [0.84, 0.018],
        [0.85, 0.036],
        [0.81, 0.052],
        [0.75, 0.06],
        [0, 0.06],
      ],
      { segments: 64 },
    );
    composer.add(foot, daisMaterial, createMatrix({ position: [0, -0.018, 0] }), {
      castShadow: false,
      receiveShadow: true,
    });
    this.stageRoot.add(composer.build('Atelier.StageGeometry'));
  }

  private buildCharacter(seed: string): ProtagonistAssetSnapshot {
    const started = performance.now();
    try {
      const instance = protagonistAsset.create(
        {},
        { seed, materials: this.materials, resources: this.resources },
      );
      this.asset = instance;
      instance.root.position.y = PROTAGONIST_SHOWCASE_STAGE_Y;
      this.characterRoot.add(instance.root);
      const validation = validateAssetInstance(instance);
      const generationMs = Number((performance.now() - started).toFixed(2));
      return Object.freeze({
        name: instance.metadata.displayName,
        kind: instance.metadata.kind,
        seed: instance.metadata.seed,
        status: validation.valid ? 'ready' : 'invalid',
        issues: Object.freeze(validation.issues.map((issue) => `${issue.mesh}: ${issue.issue}`)),
        generationMs,
        meshCount: instance.metadata.meshCount,
        triangleCount: instance.metadata.triangleCount,
        vertexCount: instance.metadata.vertexCount,
        materialCount: instance.metadata.materialCount,
        geometryCount: instance.metadata.geometryCount,
        bounds: toBounds(instance),
      });
    } catch (error) {
      const generationMs = Number((performance.now() - started).toFixed(2));
      return Object.freeze({
        name: protagonistAsset.displayName,
        kind: protagonistAsset.kind,
        seed,
        status: 'error',
        issues: Object.freeze([error instanceof Error ? error.message : String(error)]),
        generationMs,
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
      });
    }
  }
}

function toBounds(instance: ProceduralAssetInstance): ProtagonistBounds {
  const { min, max } = instance.bounds;
  const size = instance.bounds.getSize(new Vector3());
  return Object.freeze({
    min: Object.freeze([min.x, min.y, min.z] as [number, number, number]),
    max: Object.freeze([max.x, max.y, max.z] as [number, number, number]),
    size: Object.freeze([size.x, size.y, size.z] as [number, number, number]),
  });
}
