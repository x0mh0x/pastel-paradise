export type QualityTier = 'low' | 'medium' | 'high';

const TIER_ORDER: readonly QualityTier[] = ['low', 'medium', 'high'];
const PIXEL_RATIO_CAPS: Readonly<Record<QualityTier, number>> = {
  low: 0.85,
  medium: 1.35,
  high: 2,
};

export interface AdaptiveQualityOptions {
  devicePixelRatio: number;
  initialTier?: QualityTier;
  targetFrameMs?: number;
  degradeAfterFrames?: number;
  recoverAfterFrames?: number;
  cooldownFrames?: number;
}

/**
 * Frame-time governor. It trades internal resolution for frame rate while
 * preserving the CSS layout size, and uses hysteresis so quality does not flap.
 */
export class AdaptiveQualityController {
  private devicePixelRatio: number;
  private tier: QualityTier;
  private readonly targetFrameMs: number;
  private readonly degradeAfterFrames: number;
  private readonly recoverAfterFrames: number;
  private readonly cooldownFrames: number;
  private slowFrames = 0;
  private fastFrames = 0;
  private cooldown = 0;

  constructor(options: AdaptiveQualityOptions) {
    this.devicePixelRatio = validatePixelRatio(options.devicePixelRatio);
    this.tier = options.initialTier ?? 'high';
    this.targetFrameMs = options.targetFrameMs ?? 1000 / 60;
    this.degradeAfterFrames = options.degradeAfterFrames ?? 24;
    this.recoverAfterFrames = options.recoverAfterFrames ?? 180;
    this.cooldownFrames = options.cooldownFrames ?? 60;
  }

  get currentTier(): QualityTier {
    return this.tier;
  }

  /** Effective renderer pixel ratio: device DPR capped by the active tier. */
  get pixelRatio(): number {
    return Math.max(0.5, Math.min(this.devicePixelRatio, PIXEL_RATIO_CAPS[this.tier]));
  }

  setDevicePixelRatio(value: number): void {
    this.devicePixelRatio = validatePixelRatio(value);
  }

  recordFrame(frameMs: number): QualityTier {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return this.tier;
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return this.tier;
    }

    const slowThreshold = this.targetFrameMs * 1.35;
    const fastThreshold = this.targetFrameMs * 0.8;
    if (frameMs > slowThreshold) {
      this.slowFrames += 1;
      this.fastFrames = 0;
    } else if (frameMs < fastThreshold) {
      this.fastFrames += 1;
      this.slowFrames = 0;
    } else {
      this.slowFrames = 0;
      this.fastFrames = 0;
    }

    if (this.slowFrames >= this.degradeAfterFrames && this.stepTier(-1)) {
      this.cooldown = this.cooldownFrames;
    } else if (this.fastFrames >= this.recoverAfterFrames && this.stepTier(1)) {
      this.cooldown = this.cooldownFrames;
    }
    return this.tier;
  }

  private stepTier(direction: -1 | 1): boolean {
    const index = TIER_ORDER.indexOf(this.tier);
    const next = TIER_ORDER[index + direction];
    if (!next) return false;
    this.tier = next;
    this.slowFrames = 0;
    this.fastFrames = 0;
    return true;
  }
}

function validatePixelRatio(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError('Device pixel ratio must be a positive finite number.');
  }
  return value;
}
