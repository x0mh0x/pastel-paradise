import { DirectionalLight, HemisphereLight, Scene, type Object3D } from 'three';
import type { ProceduralAssetInstance, ProceduralAssetMetadata } from '../procedural/defineProceduralAsset';
import {
  FOUNDATION_BLOOM_ROTOR_NAME,
  foundationBloomAsset,
} from '../procedural/exhibits/foundationBloom';
import type { FrameInfo } from '../rendering/RenderLoop';
import type { WorldRuntime } from '../core/WorldRuntime';

export const PRELUDE_SEED = 'pastel-paradise:m0:foundation-bloom:v1';

export interface PreludeWorldOptions {
  seed?: string;
  reducedMotion?: boolean;
}

/**
 * M0 diagnostic world: one procedural exhibit, a soft three-point light rig,
 * and a gentle presentation motion. No exploration, player, or island systems
 * are implemented here; those arrive in later milestones.
 */
export class PreludeWorld implements WorldRuntime {
  readonly scene = new Scene();
  readonly asset: ProceduralAssetInstance;

  private readonly rotor: Object3D;
  private readonly baseBloomHeight: number;
  private readonly reducedMotion: boolean;

  constructor(options: PreludeWorldOptions = {}) {
    this.reducedMotion = options.reducedMotion ?? false;
    this.scene.name = 'PastelParadise.PreludeWorld';

    this.asset = foundationBloomAsset.create({}, { seed: options.seed ?? PRELUDE_SEED });
    this.scene.add(this.asset.root);

    const rotor = this.asset.root.getObjectByName(FOUNDATION_BLOOM_ROTOR_NAME);
    if (!rotor) {
      this.asset.dispose();
      throw new Error(`Foundation Bloom is missing its "${FOUNDATION_BLOOM_ROTOR_NAME}" node.`);
    }
    this.rotor = rotor;
    this.baseBloomHeight = rotor.position.y;

    this.addLighting();
  }

  get metadata(): ProceduralAssetMetadata {
    return this.asset.metadata;
  }

  update(frame: FrameInfo): void {
    if (this.reducedMotion) {
      this.rotor.rotation.y = 0.38;
      this.rotor.position.y = this.baseBloomHeight;
      return;
    }
    this.rotor.rotation.y = 0.38 + frame.elapsedSeconds * 0.17;
    this.rotor.position.y = this.baseBloomHeight + Math.sin(frame.elapsedSeconds * 0.92) * 0.055;
  }

  dispose(): void {
    this.asset.dispose();
    this.scene.clear();
  }

  private addLighting(): void {
    const skyFill = new HemisphereLight('#fff1fb', '#86c8ef', 1.35);
    skyFill.name = 'Light.SkyFill';
    skyFill.position.set(0, 4, 0);
    this.scene.add(skyFill);

    const key = new DirectionalLight('#fff3df', 2.35);
    key.name = 'Light.Key';
    key.position.set(4.6, 7.2, 5.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4.4;
    key.shadow.camera.right = 4.4;
    key.shadow.camera.top = 4.6;
    key.shadow.camera.bottom = -4.4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 4;
    this.scene.add(key, key.target);

    const coolFill = new DirectionalLight('#c5d8ff', 0.6);
    coolFill.name = 'Light.CoolFill';
    coolFill.position.set(-5, 2.4, -3.5);
    this.scene.add(coolFill);

    const roseRim = new DirectionalLight('#ffd1e6', 0.5);
    roseRim.name = 'Light.RoseRim';
    roseRim.position.set(-1.5, 3.5, -5.5);
    this.scene.add(roseRim);
  }
}
