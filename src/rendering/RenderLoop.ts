export interface FrameInfo {
  readonly frame: number;
  readonly deltaMs: number;
  readonly deltaSeconds: number;
  readonly elapsedSeconds: number;
}

export type FrameCallback = (frame: FrameInfo) => void;

export interface FrameScheduler {
  now(): number;
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
}

const browserScheduler: FrameScheduler = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * requestAnimationFrame lifecycle wrapper with clamped delta time and
 * injectable scheduling for deterministic tests.
 */
export class RenderLoop {
  private running = false;
  private handle: number | null = null;
  private lastTime: number | null = null;
  private elapsedMs = 0;
  private frameCount = 0;

  constructor(
    private readonly onFrame: FrameCallback,
    private readonly scheduler: FrameScheduler = browserScheduler,
    private readonly maxDeltaMs = 100,
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = null;
    this.handle = this.scheduler.request(this.tick);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.handle !== null) {
      this.scheduler.cancel(this.handle);
      this.handle = null;
    }
    this.lastTime = null;
  }

  private readonly tick = (time: number): void => {
    if (!this.running) return;
    this.handle = null;

    const rawDelta = this.lastTime === null ? 0 : time - this.lastTime;
    this.lastTime = time;
    const deltaMs = Math.min(Math.max(rawDelta, 0), this.maxDeltaMs);
    this.elapsedMs += deltaMs;
    this.frameCount += 1;

    this.onFrame({
      frame: this.frameCount,
      deltaMs,
      deltaSeconds: deltaMs / 1000,
      elapsedSeconds: this.elapsedMs / 1000,
    });

    if (this.running) {
      this.handle = this.scheduler.request(this.tick);
    }
  };
}
