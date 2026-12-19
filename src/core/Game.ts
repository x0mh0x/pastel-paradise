import { PreludeCamera } from '../camera/PreludeCamera';
import type { QualityTier } from '../rendering/AdaptiveQualityController';
import {
  RendererEngine,
  type QualityChange,
  type RendererTelemetry,
} from '../rendering/RendererEngine';
import { PreludeWorld } from '../world/PreludeWorld';
import type { WorldRuntime } from './WorldRuntime';

export type GamePhase = 'idle' | 'starting' | 'running' | 'error' | 'disposed';

export interface GameStatus {
  readonly phase: GamePhase;
  readonly renderer: string;
  readonly quality: QualityTier;
  readonly pixelRatio: number;
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly exhibitName: string;
  readonly exhibitTriangles: number;
  readonly exhibitMeshes: number;
  readonly error: string | null;
}

export const INITIAL_GAME_STATUS: Readonly<GameStatus> = Object.freeze({
  phase: 'idle',
  renderer: 'Initializing',
  quality: 'high',
  pixelRatio: 1,
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  exhibitName: 'Foundation Bloom',
  exhibitTriangles: 0,
  exhibitMeshes: 0,
  error: null,
});

export type GameStatusListener = (status: Readonly<GameStatus>) => void;

export interface GameOptions {
  container: HTMLElement;
  reducedMotion?: boolean;
}

/**
 * Composition root for the browser runtime. It wires a WorldRuntime to the
 * renderer and exposes an immutable status snapshot to any UI layer.
 */
export class Game {
  private status: Readonly<GameStatus> = INITIAL_GAME_STATUS;
  private readonly listeners = new Set<GameStatusListener>();
  private world: WorldRuntime | null = null;
  private engine: RendererEngine | null = null;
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

    this.updateStatus({ phase: 'starting', error: null });
    try {
      const reducedMotion =
        this.options.reducedMotion ??
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      const world = new PreludeWorld({ reducedMotion });
      this.world = world;
      const camera = new PreludeCamera();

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
      });
      this.engine = engine;

      const metadata = world.metadata;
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
        exhibitName: metadata.displayName,
        exhibitTriangles: metadata.triangleCount,
        exhibitMeshes: metadata.meshCount,
      });
      engine.start();
      console.info(
        `[Pastel Paradise] ${rendererLabel} renderer online — ${metadata.displayName}: ${metadata.triangleCount} triangles across ${metadata.meshCount} meshes.`,
      );
    } catch (error) {
      this.handleStartFailure(error);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseRuntime();
    this.updateStatus({ phase: 'disposed', fps: 0, drawCalls: 0, triangles: 0 });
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
    this.engine?.dispose();
    this.engine = null;
    this.world?.dispose();
    this.world = null;
  }

  private updateStatus(patch: Partial<GameStatus>): void {
    this.status = Object.freeze({ ...this.status, ...patch });
    for (const listener of this.listeners) {
      listener(this.status);
    }
  }
}
