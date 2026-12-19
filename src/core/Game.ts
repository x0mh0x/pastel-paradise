import { GardenCamera } from '../camera/GardenCamera';
import { PreludeCamera } from '../camera/PreludeCamera';
import type { QualityTier } from '../rendering/AdaptiveQualityController';
import {
  RendererEngine,
  type QualityChange,
  type RendererTelemetry,
} from '../rendering/RendererEngine';
import { PreludeWorld } from '../world/PreludeWorld';
import { AssetGardenWorld, DEFAULT_GARDEN_SEED } from '../world/AssetGardenWorld';
import type { GardenSnapshot } from '../world/gardenTypes';
import type { WorldRuntime } from './WorldRuntime';

export type GamePhase = 'idle' | 'starting' | 'running' | 'error' | 'disposed';
export type ExperienceKind = 'garden' | 'prelude';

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
  readonly error: string | null;
}

export const INITIAL_GAME_STATUS: Readonly<GameStatus> = Object.freeze({
  phase: 'idle',
  experience: 'garden',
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

    const experience = this.options.experience ?? 'garden';
    this.updateStatus({ phase: 'starting', experience, error: null });
    try {
      const reducedMotion =
        this.options.reducedMotion ??
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      let world: WorldRuntime;
      let camera: PreludeCamera | GardenCamera;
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
      } else {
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
      if (camera instanceof GardenCamera) {
        this.attachGardenControls(engine.canvas, camera);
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

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseRuntime();
    this.updateStatus({ phase: 'disposed', garden: null, fps: 0, drawCalls: 0, triangles: 0 });
  }

  private handleTelemetry(telemetry: RendererTelemetry): void {
    this.updateStatus({
      fps: telemetry.fps,
      drawCalls: telemetry.drawCalls,
      triangles: telemetry.triangles,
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
  }

  private attachGardenControls(canvas: HTMLCanvasElement, camera: GardenCamera): void {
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
      camera.orbit(event.clientX - lastX, event.clientY - lastY);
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
      camera.zoom(event.deltaY);
    };
    const onDoubleClick = (): void => camera.reset();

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
