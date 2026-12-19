import { describe, expect, it } from 'vitest';
import { AdaptiveQualityController } from '../../src/rendering/AdaptiveQualityController';

describe('AdaptiveQualityController', () => {
  it('steps down under sustained slow frames and recovers with hysteresis', () => {
    const controller = new AdaptiveQualityController({
      devicePixelRatio: 2,
      initialTier: 'high',
      targetFrameMs: 16.667,
      degradeAfterFrames: 3,
      recoverAfterFrames: 4,
      cooldownFrames: 2,
    });

    expect(controller.pixelRatio).toBe(2);
    expect(controller.recordFrame(30)).toBe('high');
    expect(controller.recordFrame(30)).toBe('high');
    expect(controller.recordFrame(30)).toBe('medium');
    expect(controller.pixelRatio).toBe(1.35);

    // Cooldown frames cannot trigger another transition.
    expect(controller.recordFrame(30)).toBe('medium');
    expect(controller.recordFrame(30)).toBe('medium');
    expect(controller.recordFrame(30)).toBe('medium');
    expect(controller.recordFrame(30)).toBe('medium');
    expect(controller.recordFrame(30)).toBe('low');
    expect(controller.pixelRatio).toBe(0.85);

    // Let the cooldown expire, then present very fast frames.
    controller.recordFrame(10);
    controller.recordFrame(10);
    expect(controller.recordFrame(10)).toBe('low');
    expect(controller.recordFrame(10)).toBe('low');
    expect(controller.recordFrame(10)).toBe('low');
    expect(controller.recordFrame(10)).toBe('medium');
    expect(controller.pixelRatio).toBe(1.35);
  });

  it('ignores invalid frame samples and caps high-DPI ratio by tier', () => {
    const controller = new AdaptiveQualityController({
      devicePixelRatio: 1.5,
      initialTier: 'high',
      degradeAfterFrames: 2,
      cooldownFrames: 0,
    });
    expect(controller.recordFrame(0)).toBe('high');
    expect(controller.recordFrame(Number.NaN)).toBe('high');
    expect(controller.pixelRatio).toBe(1.5);
    controller.setDevicePixelRatio(3);
    expect(controller.pixelRatio).toBe(2);
    expect(() => controller.setDevicePixelRatio(0)).toThrow(RangeError);
  });
});
