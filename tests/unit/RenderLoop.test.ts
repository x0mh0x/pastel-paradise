import { describe, expect, it } from 'vitest';
import { RenderLoop, type FrameInfo, type FrameScheduler } from '../../src/rendering/RenderLoop';

class ManualScheduler implements FrameScheduler {
  private nextHandle = 1;
  private readonly callbacks = new Map<number, (time: number) => void>();

  now(): number {
    return 0;
  }

  request(callback: (time: number) => void): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.callbacks.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.callbacks.delete(handle);
  }

  step(time: number): void {
    const pending = [...this.callbacks.values()];
    this.callbacks.clear();
    for (const callback of pending) callback(time);
  }

  get pendingCount(): number {
    return this.callbacks.size;
  }
}

describe('RenderLoop', () => {
  it('drives frames, clamps long pauses, and stops cleanly', () => {
    const scheduler = new ManualScheduler();
    const frames: FrameInfo[] = [];
    const loop = new RenderLoop((frame) => frames.push(frame), scheduler, 100);

    loop.start();
    expect(loop.isRunning).toBe(true);
    scheduler.step(1000);
    scheduler.step(1016);
    scheduler.step(5016);

    expect(frames).toHaveLength(3);
    expect(frames[0]).toMatchObject({ frame: 1, deltaMs: 0, elapsedSeconds: 0 });
    expect(frames[1]).toMatchObject({ frame: 2, deltaMs: 16 });
    expect(frames[1]?.deltaSeconds).toBeCloseTo(0.016);
    expect(frames[2]?.deltaMs).toBe(100);
    expect(frames[2]?.elapsedSeconds).toBeCloseTo(0.116);

    loop.stop();
    expect(loop.isRunning).toBe(false);
    expect(scheduler.pendingCount).toBe(0);
    scheduler.step(5100);
    expect(frames).toHaveLength(3);
  });

  it('is idempotent when started or stopped repeatedly', () => {
    const scheduler = new ManualScheduler();
    const loop = new RenderLoop(() => undefined, scheduler);
    loop.start();
    loop.start();
    expect(scheduler.pendingCount).toBe(1);
    loop.stop();
    loop.stop();
    expect(scheduler.pendingCount).toBe(0);
  });
});
