import { SkinnedMesh, type Object3D } from 'three';
import { clamp } from '../../utilities/math';

export const EXPRESSION_NAMES = ['neutral', 'happy', 'surprised', 'curious', 'blinking'] as const;
export type ExpressionName = (typeof EXPRESSION_NAMES)[number];

export interface ExpressionControllerOptions {
  readonly transitionSpeed?: number;
  readonly blinkSpeed?: number;
  readonly autoBlink?: boolean;
  readonly firstAutoBlinkSeconds?: number;
}

export interface ExpressionStatus {
  readonly expression: ExpressionName;
  readonly blinkWeight: number;
  readonly autoBlinkEnabled: boolean;
  readonly secondsUntilAutoBlink: number;
  readonly morphMeshCount: number;
  readonly transitioning: boolean;
}

interface MorphBinding {
  readonly mesh: SkinnedMesh;
  readonly indices: ReadonlyMap<string, number>;
}

const EXPRESSION_WEIGHTS: Readonly<Record<ExpressionName, Readonly<Record<string, number>>>> = {
  neutral: {},
  happy: { smile: 1, happyBrow: 0.85 },
  surprised: { raise: 1, wide: 0.9, surprise: 0.9 },
  curious: { curious: 1 },
  blinking: { blink: 1 },
};

const BLINK_DURATION = 0.13;
const AUTO_BLINK_INTERVALS = [3.2, 4.6, 2.8, 4.1, 3.7] as const;

/**
 * Procedural facial-expression driver. It writes morph influences directly,
 * so expressions remain independent from locomotion and skeletal animation.
 */
export class ExpressionController {
  private readonly bindings: MorphBinding[] = [];
  private readonly currentWeights = new Map<string, number>();
  private readonly transitionSpeed: number;
  private readonly blinkSpeed: number;
  private autoBlinkEnabled: boolean;
  private activeExpression: ExpressionName = 'neutral';
  private blinkPulseRemaining = 0;
  private autoBlinkPhaseRemaining = 0;
  private nextAutoBlink: number;
  private autoBlinkIndex = 0;
  private disposed = false;

  constructor(root: Object3D, private readonly options: ExpressionControllerOptions = {}) {
    this.transitionSpeed = options.transitionSpeed ?? 9;
    this.blinkSpeed = options.blinkSpeed ?? 18;
    this.autoBlinkEnabled = options.autoBlink ?? true;
    this.nextAutoBlink = options.firstAutoBlinkSeconds ?? 2.6;

    root.traverse((object) => {
      if (!(object instanceof SkinnedMesh)) return;
      const dictionary = object.morphTargetDictionary;
      if (!dictionary) return;
      const indices = new Map(Object.entries(dictionary));
      if (indices.size === 0) return;
      this.bindings.push({ mesh: object, indices });
      for (const name of indices.keys()) this.currentWeights.set(name, 0);
    });
  }

  get expression(): ExpressionName {
    return this.activeExpression;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  get morphMeshCount(): number {
    return this.bindings.length;
  }

  setExpression(expression: ExpressionName): void {
    this.assertNotDisposed();
    if (!EXPRESSION_NAMES.includes(expression)) {
      throw new RangeError(`Unknown expression: ${expression}`);
    }
    this.activeExpression = expression;
    if (expression === 'blinking') this.blinkPulseRemaining = 0;
  }

  triggerBlink(duration = BLINK_DURATION): void {
    this.assertNotDisposed();
    this.blinkPulseRemaining = Math.max(this.blinkPulseRemaining, duration);
  }

  update(deltaSeconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    const dt = Math.min(deltaSeconds, 0.1);

    let pulseWeight = 0;
    if (this.blinkPulseRemaining > 0) {
      this.blinkPulseRemaining = Math.max(0, this.blinkPulseRemaining - dt);
      const progress = 1 - this.blinkPulseRemaining / BLINK_DURATION;
      pulseWeight = Math.sin(Math.PI * clamp(progress, 0, 1));
    } else if (this.autoBlinkEnabled && this.activeExpression !== 'blinking') {
      this.nextAutoBlink -= dt;
      if (this.nextAutoBlink <= 0) {
        this.autoBlinkPhaseRemaining = BLINK_DURATION;
        this.autoBlinkIndex = (this.autoBlinkIndex + 1) % AUTO_BLINK_INTERVALS.length;
        this.nextAutoBlink = AUTO_BLINK_INTERVALS[this.autoBlinkIndex] ?? 3.4;
      }
    }

    if (this.autoBlinkPhaseRemaining > 0) {
      this.autoBlinkPhaseRemaining = Math.max(0, this.autoBlinkPhaseRemaining - dt);
      const progress = 1 - this.autoBlinkPhaseRemaining / BLINK_DURATION;
      pulseWeight = Math.max(pulseWeight, Math.sin(Math.PI * clamp(progress, 0, 1)));
    }

    const expressionWeights = EXPRESSION_WEIGHTS[this.activeExpression];
    for (const [name, current] of this.currentWeights) {
      const expressionTarget = expressionWeights[name] ?? 0;
      const target =
        name === 'blink' ? Math.max(expressionTarget, pulseWeight) : expressionTarget;
      const rate = name === 'blink' ? this.blinkSpeed : this.transitionSpeed;
      const next = current + clamp(target - current, -rate * dt, rate * dt);
      this.currentWeights.set(name, clamp(next, 0, 1));
    }

    for (const binding of this.bindings) {
      const influences = binding.mesh.morphTargetInfluences;
      if (!influences) continue;
      for (const [name, index] of binding.indices) {
        influences[index] = this.currentWeights.get(name) ?? 0;
      }
    }
  }

  getMorphWeight(name: string): number {
    return this.currentWeights.get(name) ?? 0;
  }

  getStatus(): ExpressionStatus {
    const expressionWeights = EXPRESSION_WEIGHTS[this.activeExpression];
    const transitioning = [...this.currentWeights.keys()].some((name) => {
      const target = expressionWeights[name] ?? 0;
      return Math.abs((this.currentWeights.get(name) ?? 0) - target) > 0.01;
    });
    return {
      expression: this.activeExpression,
      blinkWeight: this.currentWeights.get('blink') ?? 0,
      autoBlinkEnabled: this.autoBlinkEnabled,
      secondsUntilAutoBlink: this.nextAutoBlink,
      morphMeshCount: this.bindings.length,
      transitioning,
    };
  }

  reset(): void {
    this.assertNotDisposed();
    this.activeExpression = 'neutral';
    this.blinkPulseRemaining = 0;
    this.autoBlinkPhaseRemaining = 0;
    this.nextAutoBlink = this.options.firstAutoBlinkSeconds ?? 2.6;
    this.autoBlinkIndex = 0;
    for (const name of this.currentWeights.keys()) this.currentWeights.set(name, 0);
    this.writeCurrentWeights();
  }

  setAutoBlink(enabled: boolean): void {
    this.assertNotDisposed();
    this.autoBlinkEnabled = enabled;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const name of this.currentWeights.keys()) this.currentWeights.set(name, 0);
    this.writeCurrentWeights();
    this.bindings.length = 0;
    this.currentWeights.clear();
  }

  private writeCurrentWeights(): void {
    for (const binding of this.bindings) {
      const influences = binding.mesh.morphTargetInfluences;
      if (!influences) continue;
      for (const [name, index] of binding.indices) {
        influences[index] = this.currentWeights.get(name) ?? 0;
      }
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) throw new Error('Cannot use a disposed expression controller.');
  }
}
