import { GardenCamera } from '../camera/GardenCamera';
import { IslandShowcaseCamera, type IslandViewId } from '../camera/IslandShowcaseCamera';
import { PreludeCamera } from '../camera/PreludeCamera';
import {
  ProtagonistStudioCamera,
  type ProtagonistView,
} from '../camera/ProtagonistStudioCamera';
import type { QualityTier } from '../rendering/AdaptiveQualityController';
import {
  RendererEngine,
  type QualityChange,
  type RendererTelemetry,
} from '../rendering/RendererEngine';
import { PreludeWorld } from '../world/PreludeWorld';
import { AssetGardenWorld, DEFAULT_GARDEN_SEED } from '../world/AssetGardenWorld';
import type { GardenSnapshot } from '../world/gardenTypes';
import { ProtagonistShowcaseWorld } from '../world/ProtagonistShowcaseWorld';
import type { ProtagonistAssetSnapshot, ProtagonistSnapshot } from '../world/protagonistTypes';
import { ProtagonistAnimationWorld } from '../world/ProtagonistAnimationWorld';
import type { AnimationLabSnapshot } from '../world/animationLabTypes';
import { IslandTerrainWorld } from '../world/IslandTerrainWorld';
import type { IslandSnapshot } from '../world/islandTypes';
import type { ExpressionName } from '../characters/animation/ExpressionController';
import type { ProtagonistClipName } from '../characters/animation/clips';
import type { BiomeDensityPreset } from '../biomes/biomeTypes';
import type { WorldRuntime } from './WorldRuntime';

export type GamePhase = 'idle' | 'starting' | 'running' | 'error' | 'disposed';
export type ExperienceKind = 'island' | 'animation' | 'protagonist' | 'garden' | 'prelude';

export interface GameStatus {
  readonly phase: GamePhase;
  readonly experience: ExperienceKind;
  readonly renderer: string;
  readonly quality: QualityTier;
  readonly pixelRatio: number;
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly exhibitName: string;
  readonly exhibitTriangles: number;
  readonly exhibitMeshes: number;
  readonly garden: GardenSnapshot | null;
  readonly protagonist: ProtagonistSnapshot | null;
  readonly animation: AnimationLabSnapshot | null;
  readonly island: IslandSnapshot | null;
  readonly error: string | null;
}

export const INITIAL_GAME_STATUS: Readonly<GameStatus> = Object.freeze({
  phase: 'idle',
  experience: 'island',
  renderer: 'Initializing',
  quality: 'high',
  pixelRatio: 1,
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  exhibitName: 'Foundation Bloom',
  exhibitTriangles: 0,
  exhibitMeshes: 0,
  garden: null,
  protagonist: null,
  animation: null,
  island: null,
  error: null,
});

export type GameStatusListener = (status: Readonly<GameStatus>) => void;

export interface GameOptions {
  container: HTMLElement;
  reducedMotion?: boolean;
  experience?: ExperienceKind;
  gardenSeed?: string;
}

/**
 * Composition root for the browser runtime. It wires a WorldRuntime to the
 * renderer and exposes an immutable status snapshot to any UI layer.
 */
export class Game {
  private status: Readonly<GameStatus> = INITIAL_GAME_STATUS;
  private readonly listeners = new Set<GameStatusListener>();
  private world: WorldRuntime | null = null;
  private gardenWorld: AssetGardenWorld | null = null;
  private protagonistAsset: ProtagonistAssetSnapshot | null = null;
  private animationWorld: ProtagonistAnimationWorld | null = null;
  private islandWorld: IslandTerrainWorld | null = null;
  private islandCamera: IslandShowcaseCamera | null = null;
  private studioCamera: ProtagonistStudioCamera | null = null;
  private engine: RendererEngine | null = null;
  private detachControls: (() => void) | null = null;
  private disposed = false;

  constructor(private readonly options: GameOptions) {}

  readonly getSnapshot = (): Readonly<GameStatus> => this.status;

  readonly subscribe = (listener: GameStatusListener): (() => void) => {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start(): void {
    if (this.disposed) {
      throw new Error('Cannot start a Game instance that has been disposed.');
    }
    if (this.engine) return;

    const experience = this.options.experience ?? 'island';
    this.updateStatus({ phase: 'starting', experience, error: null });
    try {
      const reducedMotion =
        this.options.reducedMotion ??
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      let world: WorldRuntime;
      let camera: PreludeCamera | GardenCamera | ProtagonistStudioCamera | IslandShowcaseCamera;
      let initialStatus: Partial<GameStatus>;
      let startupMessage: string;
      let canvasLabel: string;

      if (experience === 'prelude') {
        const prelude = new PreludeWorld({ reducedMotion });
        this.world = prelude;
        world = prelude;
        camera = new PreludeCamera();
        initialStatus = {
          garden: null,
          exhibitName: prelude.metadata.displayName,
          exhibitTriangles: prelude.metadata.triangleCount,
          exhibitMeshes: prelude.metadata.meshCount,
        };
        startupMessage = `${prelude.metadata.displayName}: ${prelude.metadata.triangleCount} triangles across ${prelude.metadata.meshCount} meshes`;
        canvasLabel = 'Pastel Paradise procedural Foundation Bloom rendered in WebGL';
      } else if (experience === 'garden') {
        const garden = new AssetGardenWorld(this.options.gardenSeed ?? DEFAULT_GARDEN_SEED);
        this.gardenWorld = garden;
        this.world = garden;
        world = garden;
        camera = new GardenCamera();
        const snapshot = garden.getSnapshot();
        initialStatus = {
          garden: snapshot,
          exhibitName: 'Asset Validation Garden',
          exhibitTriangles: snapshot.totalTriangles,
          exhibitMeshes: snapshot.totalMeshes,
        };
        startupMessage = `M1 Validation Garden: ${snapshot.assets.length} assets, ${snapshot.totalTriangles} triangles across ${snapshot.totalMeshes} meshes`;
        canvasLabel = 'Pastel Paradise M1 procedural asset validation garden rendered in WebGL';
      } else if (experience === 'animation') {
        const animationLab = new ProtagonistAnimationWorld();
        this.world = animationLab;
        this.animationWorld = animationLab;
        world = animationLab;
        const studioCamera = new ProtagonistStudioCamera();
        this.studioCamera = studioCamera;
        camera = studioCamera;
        const snapshot = animationLab.getSnapshot();
        animationLab.setView(studioCamera.view);
        initialStatus = {
          garden: null,
          protagonist: null,
          animation: snapshot,
          island: null,
          exhibitName: snapshot.name,
          exhibitTriangles: snapshot.triangleCount,
          exhibitMeshes: snapshot.meshCount,
        };
        startupMessage = `M3 Animation Laboratory: ${snapshot.name} — ${snapshot.boneCount} bones, ${snapshot.skinnedMeshCount} skinned meshes, ${snapshot.triangleCount} triangles`;
        canvasLabel = 'Pastel Paradise M3 rigged protagonist Mira Sunwake rendered in the animation laboratory';
      } else if (experience === 'protagonist') {
        const showcase = new ProtagonistShowcaseWorld();
        this.world = showcase;
        world = showcase;
        const studioCamera = new ProtagonistStudioCamera();
        this.studioCamera = studioCamera;
        camera = studioCamera;
        const asset = showcase.snapshot;
        this.protagonistAsset = asset;
        const snapshot: ProtagonistSnapshot = Object.freeze({ ...asset, activeView: studioCamera.view });
        initialStatus = {
          garden: null,
          animation: null,
          island: null,
          protagonist: snapshot,
          exhibitName: asset.name,
          exhibitTriangles: asset.triangleCount,
          exhibitMeshes: asset.meshCount,
        };
        startupMessage = `M2 Protagonist Atelier: ${asset.name} — ${asset.triangleCount} triangles across ${asset.meshCount} meshes`;
        canvasLabel = 'Pastel Paradise M2 protagonist Mira Sunwake rendered in the character atelier';
      } else {
        const island = new IslandTerrainWorld({ reducedMotion });
        this.world = island;
        this.islandWorld = island;
        world = island;
        const islandCamera = new IslandShowcaseCamera();
        this.islandCamera = islandCamera;
        camera = islandCamera;
        const snapshot = island.getSnapshot();
        initialStatus = {
          garden: null,
          protagonist: null,
          animation: null,
          island: snapshot,
          exhibitName: snapshot.name,
          exhibitTriangles: snapshot.sceneTriangleCount,
          exhibitMeshes: snapshot.meshCount,
        };
        startupMessage = `M4.2 Dressed Island Showcase: ${snapshot.name} — ${snapshot.biome.instanceCount} biome instances, ${snapshot.totalSceneTriangleCount} scene triangles, ${snapshot.regions.length} regions`;
        canvasLabel = 'Pastel Paradise M4.2 biome-dressed procedural island rendered in WebGL';
      }

      const engine = new RendererEngine({
        container: this.options.container,
        scene: world.scene,
        camera: camera.camera,
        onUpdate: (frame) => {
          camera.update(frame.elapsedSeconds);
          world.update(frame);
        },
        onTelemetry: (telemetry) => this.handleTelemetry(telemetry),
        onQualityChange: (quality) => this.handleQualityChange(quality),
        canvasLabel,
      });
      this.engine = engine;
      if (
        camera instanceof GardenCamera ||
        camera instanceof ProtagonistStudioCamera ||
        camera instanceof IslandShowcaseCamera
      ) {
        this.attachOrbitControls(engine.canvas, camera);
      }

      const context = engine.renderer.getContext();
      const rendererLabel =
        typeof WebGL2RenderingContext !== 'undefined' && context instanceof WebGL2RenderingContext
          ? 'WebGL 2'
          : 'WebGL';
      this.updateStatus({
        phase: 'running',
        renderer: rendererLabel,
        quality: engine.currentQuality,
        pixelRatio: Number(engine.currentPixelRatio.toFixed(2)),
        ...initialStatus,
      });
      engine.start();
      console.info(`[Pastel Paradise] ${rendererLabel} renderer online — ${startupMessage}.`);
    } catch (error) {
      this.handleStartFailure(error);
    }
  }

  /** Regenerates the M1 validation garden from a new deterministic seed. */
  regenerateGarden(seed: string): GardenSnapshot {
    if (!this.gardenWorld) {
      throw new Error('Garden regeneration is only available in the garden experience.');
    }
    const snapshot = this.gardenWorld.regenerate(seed);
    this.updateStatus({
      garden: snapshot,
      exhibitTriangles: snapshot.totalTriangles,
      exhibitMeshes: snapshot.totalMeshes,
      error: null,
    });
    console.info(
      `[Pastel Paradise] Garden regenerated with seed "${snapshot.seed}" — ${snapshot.assets.length} assets, ${snapshot.totalTriangles} triangles in ${snapshot.totalGenerationMs} ms.`,
    );
    return snapshot;
  }

  /** Selects a named inspection view in the M2 protagonist atelier. */
  setProtagonistView(view: ProtagonistView): ProtagonistSnapshot {
    if (!this.studioCamera || !this.protagonistAsset) {
      throw new Error('Protagonist view control is only available in the protagonist experience.');
    }
    this.studioCamera.setView(view);
    const snapshot: ProtagonistSnapshot = Object.freeze({
      ...this.protagonistAsset,
      activeView: this.studioCamera.view,
    });
    this.updateStatus({ protagonist: snapshot });
    return snapshot;
  }

  /** Selects a named inspection view in the M3 animation laboratory. */
  setAnimationView(view: ProtagonistView): AnimationLabSnapshot {
    if (!this.studioCamera || !this.animationWorld) {
      throw new Error('Animation view control is only available in the animation experience.');
    }
    this.animationWorld.setView(view);
    this.studioCamera.setView(view);
    const snapshot = this.animationWorld.getSnapshot();
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  playAnimation(name: ProtagonistClipName): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Animation playback is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.playAnimation(name);
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  setExpression(expression: ExpressionName): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Expression control is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.setExpression(expression);
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  triggerBlink(): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Expression control is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.triggerBlink();
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  pauseAnimation(): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Animation playback is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.pause();
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  resumeAnimation(): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Animation playback is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.resume();
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  resetAnimation(): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Animation playback is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.reset();
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  setAnimationSpeed(speed: number): AnimationLabSnapshot {
    if (!this.animationWorld) {
      throw new Error('Animation playback is only available in the animation experience.');
    }
    const snapshot = this.animationWorld.setSpeed(speed);
    this.updateStatus({ animation: snapshot });
    return snapshot;
  }

  /** Selects a named inspection view in the M4.1 island terrain showcase. */
  setIslandView(view: IslandViewId): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Island view control is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setView(view);
    this.islandCamera?.setView(view);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  /** Rebuilds the island deterministically from a new seed. */
  regenerateIsland(seed: string): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Island regeneration is only available in the island experience.');
    }
    const snapshot = this.islandWorld.regenerate(seed);
    this.updateStatus({
      island: snapshot,
      exhibitName: snapshot.name,
      exhibitTriangles: snapshot.sceneTriangleCount,
      exhibitMeshes: snapshot.meshCount,
      error: null,
    });
    console.info(
      `[Pastel Paradise] Island regenerated with seed "${snapshot.seed}" — ${snapshot.triangleCount} terrain triangles in ${snapshot.generationMs} ms.`,
    );
    return snapshot;
  }

  setIslandRegionOverlayVisible(visible: boolean): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Region overlay control is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setRegionOverlayVisible(visible);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  setIslandBiomeVisible(visible: boolean): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Biome visibility is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setBiomeVisibility(visible);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  setIslandVegetationVisible(visible: boolean): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Vegetation visibility is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setVegetationVisibility(visible);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  setIslandNaturalDecorationVisible(visible: boolean): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Natural decoration visibility is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setNaturalDecorationVisibility(visible);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  setIslandBiomeDensity(preset: BiomeDensityPreset): IslandSnapshot {
    if (!this.islandWorld) {
      throw new Error('Biome density is only available in the island experience.');
    }
    const snapshot = this.islandWorld.setBiomeDensity(preset);
    this.updateStatus({ island: snapshot });
    return snapshot;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseRuntime();
    this.updateStatus({
      phase: 'disposed',
      garden: null,
      protagonist: null,
      animation: null,
      island: null,
      fps: 0,
      drawCalls: 0,
      triangles: 0,
    });
  }

  private handleTelemetry(telemetry: RendererTelemetry): void {
    this.updateStatus({
      fps: telemetry.fps,
      drawCalls: telemetry.drawCalls,
      triangles: telemetry.triangles,
      animation: this.animationWorld?.getSnapshot() ?? null,
      island: this.islandWorld?.getSnapshot() ?? null,
    });
  }

  private handleQualityChange(quality: QualityChange): void {
    this.updateStatus({
      quality: quality.tier,
      pixelRatio: Number(quality.pixelRatio.toFixed(2)),
    });
  }

  private handleStartFailure(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.releaseRuntime();
    this.updateStatus({ phase: 'error', error: message });
    console.error('[Pastel Paradise] Renderer failed to start.', error);
  }

  private releaseRuntime(): void {
    this.detachControls?.();
    this.detachControls = null;
    this.engine?.dispose();
    this.engine = null;
    this.world?.dispose();
    this.world = null;
    this.gardenWorld = null;
    this.protagonistAsset = null;
    this.animationWorld = null;
    this.islandWorld = null;
    this.islandCamera = null;
    this.studioCamera = null;
  }

  private attachOrbitControls(
    canvas: HTMLCanvasElement,
    controller: Pick<GardenCamera, 'orbit' | 'zoom' | 'reset'>,
  ): void {
    let dragging = false;
    let pointerId = -1;
    let lastX = 0;
    let lastY = 0;
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';

    const onPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      dragging = true;
      pointerId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const onPointerMove = (event: PointerEvent): void => {
      if (!dragging || event.pointerId !== pointerId) return;
      controller.orbit(event.clientX - lastX, event.clientY - lastY);
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerEnd = (event: PointerEvent): void => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = -1;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      canvas.style.cursor = 'grab';
    };
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      controller.zoom(event.deltaY);
    };
    const onDoubleClick = (): void => controller.reset();

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDoubleClick);
    this.detachControls = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDoubleClick);
    };
  }

  private updateStatus(patch: Partial<GameStatus>): void {
    this.status = Object.freeze({ ...this.status, ...patch });
    for (const listener of this.listeners) {
      listener(this.status);
    }
  }
}
