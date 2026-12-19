import * as THREE from 'three';
import { AdaptiveQualityController, type QualityTier } from './AdaptiveQualityController';
import { RenderLoop, type FrameInfo } from './RenderLoop';

export interface RendererTelemetry {
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly points: number;
  readonly lines: number;
  readonly frame: number;
}

export interface QualityChange {
  readonly tier: QualityTier;
  readonly pixelRatio: number;
}

export interface RendererEngineOptions {
  container: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  onUpdate?: (frame: FrameInfo) => void;
  onTelemetry?: (telemetry: RendererTelemetry) => void;
  onQualityChange?: (quality: QualityChange) => void;
  onResize?: (width: number, height: number) => void;
  initialTier?: QualityTier;
  canvasLabel?: string;
}

/**
 * Owns the WebGLRenderer, its canvas, resize observation, adaptive quality,
 * and animation loop. Scene content and gameplay never touch renderer internals.
 */
export class RendererEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;

  private readonly quality: AdaptiveQualityController;
  private readonly loop: RenderLoop;
  private readonly resizeObserver: ResizeObserver | null;
  private width = 1;
  private height = 1;
  private disposed = false;
  private telemetryAccumulatorMs = 0;
  private smoothedFps = 0;

  constructor(private readonly options: RendererEngineOptions) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'game-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute(
      'aria-label',
      options.canvasLabel ?? 'Pastel Paradise procedural Foundation Bloom rendered in WebGL',
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.quality = new AdaptiveQualityController({
      devicePixelRatio: window.devicePixelRatio || 1,
      initialTier: options.initialTier,
    });
    options.container.appendChild(this.canvas);

    this.resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            this.resize();
          });
    this.resizeObserver?.observe(options.container);
    window.addEventListener('resize', this.handleWindowResize);

    this.loop = new RenderLoop(this.handleFrame);
    this.resize();
  }

  get currentQuality(): QualityTier {
    return this.quality.currentTier;
  }

  get currentPixelRatio(): number {
    return this.quality.pixelRatio;
  }

  start(): void {
    if (this.disposed) {
      throw new Error('Cannot start a RendererEngine that has been disposed.');
    }
    this.loop.start();
  }

  stop(): void {
    this.loop.stop();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.stop();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleWindowResize);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private readonly handleWindowResize = (): void => {
    this.resize();
  };

  private readonly resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, Math.floor(this.options.container.clientWidth));
    const height = Math.max(1, Math.floor(this.options.container.clientHeight));
    this.width = width;
    this.height = height;

    this.quality.setDevicePixelRatio(window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(width, height, false);
    this.options.camera.aspect = width / height;
    this.options.camera.updateProjectionMatrix();
    this.options.onResize?.(width, height);
  };

  private readonly handleFrame = (frame: FrameInfo): void => {
    if (this.disposed) return;

    const previousTier = this.quality.currentTier;
    const nextTier = this.quality.recordFrame(frame.deltaMs);
    if (nextTier !== previousTier) {
      this.renderer.setPixelRatio(this.quality.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
      this.options.onQualityChange?.({
        tier: nextTier,
        pixelRatio: this.quality.pixelRatio,
      });
    }

    this.options.onUpdate?.(frame);
    this.renderer.render(this.options.scene, this.options.camera);
    this.collectTelemetry(frame);
  };

  private collectTelemetry(frame: FrameInfo): void {
    if (frame.deltaMs <= 0) return;
    const instantaneousFps = 1000 / frame.deltaMs;
    this.smoothedFps = this.smoothedFps === 0 ? instantaneousFps : this.smoothedFps * 0.9 + instantaneousFps * 0.1;
    this.telemetryAccumulatorMs += frame.deltaMs;

    if (this.telemetryAccumulatorMs < 500) return;
    this.telemetryAccumulatorMs = 0;
    const info = this.renderer.info.render;
    this.options.onTelemetry?.({
      fps: Math.round(this.smoothedFps),
      drawCalls: info.calls,
      triangles: info.triangles,
      points: info.points,
      lines: info.lines,
      frame: frame.frame,
    });
  }
}
