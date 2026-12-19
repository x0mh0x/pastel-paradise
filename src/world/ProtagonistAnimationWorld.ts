import { CatmullRomCurve3, DirectionalLight, Group, HemisphereLight, Scene, Vector3 } from 'three';
import { PROTAGONIST_SHOWCASE_STAGE_Y } from '../camera/ProtagonistStudioCamera';
import {
  createProtagonistAnimationClips,
  type ProtagonistClipName,
} from '../characters/animation/clips';
import { CharacterAnimationController } from '../characters/animation/CharacterAnimationController';
import { ExpressionController, type ExpressionName } from '../characters/animation/ExpressionController';
import { SecondaryMotionController } from '../characters/animation/SecondaryMotionController';
import { getRig, getSkinnedMeshes, riggedProtagonistAsset } from '../characters/rigging/skinnedProtagonist';
import { DisposalRegistry } from '../core/DisposalRegistry';
import type { WorldRuntime } from '../core/WorldRuntime';
import { createLatheGeometry, createMatrix, createRoundedFootprintGeometry, createSweepGeometry } from '../geometry';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { MeshComposer } from '../procedural/MeshComposer';
import type { ProceduralAssetInstance } from '../procedural/defineProceduralAsset';
import { validateAssetInstance } from '../procedural/validateAsset';
import type { FrameInfo } from '../rendering/RenderLoop';
import type { ProtagonistBounds } from './protagonistTypes';
import type { AnimationLabSnapshot } from './animationLabTypes';

export const DEFAULT_ANIMATION_LAB_SEED = 'mira-sunwake:m3:v1';

/**
 * Dedicated M3 animation laboratory. It preserves the M2 atelier's neutral
 * presentation while adding skeletal playback, expressions, and secondary motion.
 */
export class ProtagonistAnimationWorld implements WorldRuntime {
  readonly scene = new Scene();

  private asset: ProceduralAssetInstance | null = null;
  private animationController: CharacterAnimationController | null = null;
  private expressionController: ExpressionController | null = null;
  private secondaryController: SecondaryMotionController | null = null;
  private readonly stageRoot = new Group();
  private readonly characterRoot = new Group();
  private readonly stageResources = new DisposalRegistry();
  private readonly stageMaterials = new MaterialLibrary();
  private readonly materials = new MaterialLibrary();
  private readonly resources = new DisposalRegistry();
  private disposed = false;
  private assetStatus: AnimationLabSnapshot['status'] = 'error';
  private assetIssues: readonly string[] = Object.freeze([]);
  private animationUpdateMs = 0;
  private expressionUpdateMs = 0;
  private secondaryMotionUpdateMs = 0;
  private activeView: AnimationLabSnapshot['activeView'] = 'showcase';

  constructor(seed = DEFAULT_ANIMATION_LAB_SEED) {
    this.scene.name = 'PastelParadise.ProtagonistAnimationLab';
    this.stageRoot.name = 'AnimationLab.Stage';
    this.characterRoot.name = 'AnimationLab.CharacterSlot';
    this.scene.add(this.stageRoot, this.characterRoot);
    this.addLighting();
    this.buildStage();
    this.buildCharacter(seed);
  }

  update(frame: FrameInfo): void {
    if (this.disposed) return;
    const controller = this.animationController;
    const expressions = this.expressionController;
    const secondary = this.secondaryController;
    const root = this.asset?.root;
    if (!controller || !expressions || !secondary || !root) return;

    if (!controller.isPaused) {
      const animationStart = performance.now();
      controller.update(frame.deltaSeconds);
      this.animationUpdateMs = smoothMeasurement(this.animationUpdateMs, performance.now() - animationStart);

      // Springs must sample the freshly animated pelvis before applying their
      // own local rotations for the current frame.
      root.updateMatrixWorld(true);

      const expressionStart = performance.now();
      expressions.update(frame.deltaSeconds);
      this.expressionUpdateMs = smoothMeasurement(this.expressionUpdateMs, performance.now() - expressionStart);

      const secondaryStart = performance.now();
      secondary.update(frame.deltaSeconds, {
        clipName: (controller.activeClip ?? 'idle') as ProtagonistClipName,
      });
      this.secondaryMotionUpdateMs = smoothMeasurement(
        this.secondaryMotionUpdateMs,
        performance.now() - secondaryStart,
      );
    }
  }

  getSnapshot(): AnimationLabSnapshot {
    const controller = this.animationController;
    const expressions = this.expressionController;
    const secondary = this.secondaryController;
    const asset = this.asset;
    if (!controller || !expressions || !secondary || !asset) {
      return this.errorSnapshot();
    }
    const animationStatus = controller.getStatus();
    const expressionStatus = expressions.getStatus();
    const secondaryStatus = secondary.getStatus();
    return Object.freeze({
      name: asset.metadata.displayName,
      kind: asset.metadata.kind,
      seed: asset.metadata.seed,
      status: this.assetStatus,
      issues: Object.freeze(this.assetIssues),
      generationMs: this.generationMs,
      meshCount: asset.metadata.meshCount,
      triangleCount: asset.metadata.triangleCount,
      vertexCount: asset.metadata.vertexCount,
      materialCount: asset.metadata.materialCount,
      geometryCount: asset.metadata.geometryCount,
      bounds: toBounds(asset),
      activeAnimation: (animationStatus.activeClip ?? 'idle') as ProtagonistClipName,
      clipTime: Number(controller.activeTime.toFixed(3)),
      expression: expressionStatus.expression,
      playbackSpeed: animationStatus.speed,
      animationState: animationStatus.state,
      boneCount: getRig(asset.root).bones.length,
      skinnedMeshCount: getSkinnedMeshes(asset.root).length,
      secondaryMotion: Object.freeze({
        boneCount: secondaryStatus.boneCount,
        activeClip: secondaryStatus.activeClip,
        maxAngle: Number(secondaryStatus.maxAngle.toFixed(4)),
        energy: Number(secondaryStatus.energy.toFixed(5)),
        stable: secondaryStatus.stable,
      }),
      animationUpdateMs: Number(this.animationUpdateMs.toFixed(3)),
      expressionUpdateMs: Number(this.expressionUpdateMs.toFixed(3)),
      secondaryMotionUpdateMs: Number(this.secondaryMotionUpdateMs.toFixed(3)),
      activeView: this.activeView,
    });
  }

  playAnimation(name: ProtagonistClipName, fadeDuration = 0.22): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.animationController?.play(name, { fadeDuration });
    return this.getSnapshot();
  }

  setExpression(expression: ExpressionName): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.expressionController?.setExpression(expression);
    return this.getSnapshot();
  }

  triggerBlink(): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.expressionController?.triggerBlink();
    return this.getSnapshot();
  }

  pause(): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.animationController?.pause();
    return this.getSnapshot();
  }

  resume(): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.animationController?.resume();
    return this.getSnapshot();
  }

  reset(): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.animationController?.reset();
    this.expressionController?.reset();
    this.secondaryController?.reset();
    return this.getSnapshot();
  }

  setSpeed(speed: number): AnimationLabSnapshot {
    this.assertNotDisposed();
    this.animationController?.setSpeed(speed);
    return this.getSnapshot();
  }

  setView(view: AnimationLabSnapshot['activeView']): void {
    this.activeView = view;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.animationController?.dispose();
    this.expressionController?.dispose();
    this.secondaryController?.dispose();
    this.animationController = null;
    this.expressionController = null;
    this.secondaryController = null;
    this.asset?.dispose();
    this.asset = null;
    this.characterRoot.clear();
    this.resources.dispose();
    this.materials.dispose();
    this.stageResources.dispose();
    this.stageMaterials.dispose();
    this.scene.clear();
  }

  private generationMs = 0;

  private buildCharacter(seed: string): void {
    const started = performance.now();
    try {
      const instance = riggedProtagonistAsset.create(
        {},
        { seed, materials: this.materials, resources: this.resources },
      );
      this.asset = instance;
      instance.root.position.y = PROTAGONIST_SHOWCASE_STAGE_Y;
      this.characterRoot.add(instance.root);

      const rig = getRig(instance.root);
      this.animationController = new CharacterAnimationController({
        root: instance.root,
        clips: { ...createProtagonistAnimationClips() },
      });
      this.expressionController = new ExpressionController(instance.root);
      this.secondaryController = new SecondaryMotionController(rig);
      const validation = validateAssetInstance(instance);
      this.assetStatus = validation.valid ? 'ready' : 'invalid';
      this.assetIssues = Object.freeze(
        validation.issues.map((issue) => `${issue.mesh}: ${issue.issue}`),
      );
      this.generationMs = Number((performance.now() - started).toFixed(2));
    } catch (error) {
      this.generationMs = Number((performance.now() - started).toFixed(2));
      console.error('[Pastel Paradise] Failed to build the rigged protagonist.', error);
    }
  }

  private errorSnapshot(): AnimationLabSnapshot {
    return Object.freeze({
      name: riggedProtagonistAsset.displayName,
      kind: riggedProtagonistAsset.kind,
      seed: DEFAULT_ANIMATION_LAB_SEED,
      status: 'error',
      issues: Object.freeze(['Rigged protagonist is unavailable.']),
      generationMs: this.generationMs,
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
      activeAnimation: 'idle',
      clipTime: 0,
      expression: 'neutral',
      playbackSpeed: 1,
      animationState: 'idle',
      boneCount: 0,
      skinnedMeshCount: 0,
      secondaryMotion: Object.freeze({
        boneCount: 0,
        activeClip: 'idle',
        maxAngle: 0,
        energy: 0,
        stable: true,
      }),
      animationUpdateMs: 0,
      expressionUpdateMs: 0,
      secondaryMotionUpdateMs: 0,
      activeView: this.activeView,
    });
  }

  private addLighting(): void {
    const ambient = new HemisphereLight('#fff7fb', '#e6d3de', 1.12);
    ambient.name = 'AnimationLab.Light.Hemisphere';
    ambient.position.set(0, 4, 0);
    this.scene.add(ambient);

    const key = new DirectionalLight('#fff0de', 2.48);
    key.name = 'AnimationLab.Light.Key';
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
    fill.name = 'AnimationLab.Light.Fill';
    fill.position.set(3.8, 2.5, 3.4);
    this.scene.add(fill);

    const rim = new DirectionalLight('#ffd5e7', 0.72);
    rim.name = 'AnimationLab.Light.Rim';
    rim.position.set(2.2, 3.5, -4.4);
    this.scene.add(rim);

    const bounce = new DirectionalLight('#ffe0c7', 0.32);
    bounce.name = 'AnimationLab.Light.Bounce';
    bounce.position.set(-1.5, 0.8, 3.2);
    this.scene.add(bounce);
  }

  private buildStage(): void {
    const composer = new MeshComposer(this.stageResources);
    const floorMaterial = this.stageMaterials.getPreset('animation.floor', 'ceramic', {
      color: '#f8edf1',
      roughness: 0.66,
      clearcoat: 0.14,
      clearcoatRoughness: 0.5,
      sheen: 0.22,
      sheenColor: '#fff8fb',
    });
    const daisMaterial = this.stageMaterials.getPreset('animation.dais', 'ceramic', {
      color: '#fff7ea',
      roughness: 0.44,
      clearcoat: 0.32,
      clearcoatRoughness: 0.34,
      sheen: 0.2,
      sheenColor: '#ffffff',
    });
    const goldMaterial = this.stageMaterials.getPreset('animation.rim', 'decorativeMetal', {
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
    this.stageRoot.add(composer.build('AnimationLab.StageGeometry'));
  }

  private assertNotDisposed(): void {
    if (this.disposed) throw new Error('Cannot use a disposed animation world.');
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

function smoothMeasurement(previous: number, sample: number): number {
  return previous === 0 ? sample : previous * 0.85 + sample * 0.15;
}
