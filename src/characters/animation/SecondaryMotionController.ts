import { Euler, Vector3, type Bone } from 'three';
import { clamp } from '../../utilities/math';
import type { ProtagonistSkeleton } from '../rigging/skeleton';

export const SECONDARY_MOTION_BONES = [
  'PonytailBase',
  'PonytailMid',
  'PonytailTip',
  'RibbonBow',
  'RibbonTailL',
  'RibbonTailR',
  'SkirtFront',
  'SkirtBack',
  'SkirtLeft',
  'SkirtRight',
  'ScarfTailL',
  'ScarfTailR',
  'Pouch',
  'Charm',
] as const;

export type SecondaryMotionBoneName = (typeof SECONDARY_MOTION_BONES)[number];

export interface SecondaryMotionInput {
  readonly clipName: string;
  readonly intensity?: number;
}

export interface SecondaryMotionStatus {
  readonly boneCount: number;
  readonly active: boolean;
  readonly activeClip: string;
  readonly intensity: number;
  readonly maxAngle: number;
  readonly energy: number;
  readonly lastDeltaSeconds: number;
  readonly stable: boolean;
  readonly verticalAcceleration: number;
}

interface SpringChannel {
  angle: number;
  velocity: number;
}

interface SecondaryResponse {
  readonly sway: number;
  readonly vertical: number;
  readonly lateral: number;
  readonly forward: number;
  readonly stiffness: number;
  readonly damping: number;
  readonly maxAngle: number;
}

interface SecondaryState {
  readonly bone: Bone;
  readonly pitch: SpringChannel;
  readonly yaw: SpringChannel;
  readonly roll: SpringChannel;
  readonly response: SecondaryResponse;
  readonly phaseOffset: number;
}

const DEFAULT_RESPONSE: SecondaryResponse = {
  sway: 0.04,
  vertical: 0.035,
  lateral: 0.025,
  forward: 0.02,
  stiffness: 44,
  damping: 10.5,
  maxAngle: 0.34,
};

const CLIP_INTENSITY: Readonly<Record<string, number>> = {
  idle: 0.12,
  walk: 0.45,
  run: 1,
  jump: 0.75,
  wave: 0.3,
  celebration: 0.55,
};

const CLIP_CADENCE: Readonly<Record<string, number>> = {
  idle: 0.55,
  walk: 5.8,
  run: 8.4,
  jump: 3.5,
  wave: 4.2,
  celebration: 4.6,
};

function spring(): SpringChannel {
  return { angle: 0, velocity: 0 };
}

function response(overrides: Partial<SecondaryResponse>): SecondaryResponse {
  return { ...DEFAULT_RESPONSE, ...overrides };
}

/**
 * Deterministic damped springs for hair, skirt, and hanging accessories.
 * Springs are evaluated in bounded substeps after skeletal animation updates.
 */
export class SecondaryMotionController {
  private readonly states = new Map<SecondaryMotionBoneName, SecondaryState>();
  private readonly pelvis: Bone | null;
  private readonly currentPosition = new Vector3();
  private readonly currentVelocity = new Vector3();
  private readonly currentAcceleration = new Vector3();
  private previousPosition: Vector3 | null = null;
  private previousVelocity: Vector3 | null = null;
  private phase = 0;
  private activeClip = 'idle';
  private activeIntensity = 0;
  private lastDelta = 0;
  private disposed = false;

  constructor(rig: ProtagonistSkeleton) {
    this.pelvis = rig.boneMap.get('Pelvis') ?? null;
    const definitions: Readonly<Record<SecondaryMotionBoneName, SecondaryResponse>> = {
      PonytailBase: response({ sway: 0.035, vertical: 0.045, maxAngle: 0.2 }),
      PonytailMid: response({ sway: 0.07, vertical: 0.08, lateral: 0.05, maxAngle: 0.28 }),
      PonytailTip: response({ sway: 0.1, vertical: 0.11, lateral: 0.075, maxAngle: 0.36 }),
      RibbonBow: response({ sway: 0.03, vertical: 0.035, maxAngle: 0.18 }),
      RibbonTailL: response({ sway: 0.075, vertical: 0.08, lateral: 0.055, maxAngle: 0.34 }),
      RibbonTailR: response({ sway: 0.07, vertical: 0.075, lateral: 0.05, maxAngle: 0.34 }),
      SkirtFront: response({ sway: 0.045, vertical: 0.03, forward: 0.035, maxAngle: 0.22 }),
      SkirtBack: response({ sway: 0.045, vertical: 0.03, forward: 0.03, maxAngle: 0.22 }),
      SkirtLeft: response({ sway: 0.05, vertical: 0.032, lateral: 0.04, maxAngle: 0.25 }),
      SkirtRight: response({ sway: 0.05, vertical: 0.032, lateral: 0.04, maxAngle: 0.25 }),
      ScarfTailL: response({ sway: 0.06, vertical: 0.06, forward: 0.045, maxAngle: 0.3 }),
      ScarfTailR: response({ sway: 0.055, vertical: 0.055, forward: 0.04, maxAngle: 0.3 }),
      Pouch: response({ sway: 0.035, vertical: 0.03, lateral: 0.025, maxAngle: 0.18 }),
      Charm: response({ sway: 0.05, vertical: 0.04, lateral: 0.035, maxAngle: 0.25 }),
    };

    for (const name of SECONDARY_MOTION_BONES) {
      const bone = rig.boneMap.get(name);
      if (!bone) throw new Error(`Secondary motion bone "${name}" is missing from the rig.`);
      this.states.set(name, {
        bone,
        pitch: spring(),
        yaw: spring(),
        roll: spring(),
        response: definitions[name],
        phaseOffset: (name.length % 5) * 0.28,
      });
    }
  }

  get boneCount(): number {
    return this.states.size;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  update(deltaSeconds: number, input: SecondaryMotionInput): void {
    if (this.disposed) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    const dt = Math.min(deltaSeconds, 0.1);
    this.lastDelta = dt;
    this.activeClip = input.clipName;
    this.activeIntensity = clamp(input.intensity ?? CLIP_INTENSITY[input.clipName] ?? 0.2, 0, 1);
    this.phase += dt * (CLIP_CADENCE[input.clipName] ?? 1);

    this.samplePelvisMotion(dt);
    const step = 1 / 30;
    let remaining = dt;
    let guard = 0;
    while (remaining > 1e-6 && guard < 4) {
      const substep = Math.min(step, remaining);
      this.integrate(substep);
      remaining -= substep;
      guard += 1;
    }
    this.applyRotations();
  }

  reset(): void {
    this.assertNotDisposed();
    this.phase = 0;
    this.activeClip = 'idle';
    this.activeIntensity = 0;
    this.lastDelta = 0;
    this.previousPosition = null;
    this.previousVelocity = null;
    this.currentVelocity.set(0, 0, 0);
    this.currentAcceleration.set(0, 0, 0);
    for (const state of this.states.values()) {
      state.pitch.angle = 0;
      state.pitch.velocity = 0;
      state.yaw.angle = 0;
      state.yaw.velocity = 0;
      state.roll.angle = 0;
      state.roll.velocity = 0;
      state.bone.rotation.copy(new Euler());
    }
  }

  getStatus(): SecondaryMotionStatus {
    let maxAngle = 0;
    let energy = 0;
    for (const state of this.states.values()) {
      maxAngle = Math.max(
        maxAngle,
        Math.abs(state.pitch.angle),
        Math.abs(state.yaw.angle),
        Math.abs(state.roll.angle),
      );
      energy +=
        state.pitch.angle ** 2 +
        state.pitch.velocity ** 2 +
        state.yaw.angle ** 2 +
        state.yaw.velocity ** 2 +
        state.roll.angle ** 2 +
        state.roll.velocity ** 2;
    }
    return {
      boneCount: this.states.size,
      active: this.activeIntensity > 0,
      activeClip: this.activeClip,
      intensity: this.activeIntensity,
      maxAngle,
      energy,
      lastDeltaSeconds: this.lastDelta,
      stable: Number.isFinite(maxAngle) && maxAngle <= 0.36,
      verticalAcceleration: this.currentAcceleration.y,
    };
  }

  getBoneAngle(name: SecondaryMotionBoneName): { pitch: number; yaw: number; roll: number } | null {
    const state = this.states.get(name);
    if (!state) return null;
    return { pitch: state.pitch.angle, yaw: state.yaw.angle, roll: state.roll.angle };
  }

  dispose(): void {
    if (this.disposed) return;
    this.reset();
    this.disposed = true;
    this.states.clear();
  }

  private samplePelvisMotion(dt: number): void {
    if (!this.pelvis) return;
    this.pelvis.getWorldPosition(this.currentPosition);
    if (!this.previousPosition) {
      this.previousPosition = this.currentPosition.clone();
      this.previousVelocity = new Vector3();
      return;
    }

    const velocity = this.currentPosition.clone().sub(this.previousPosition).divideScalar(dt);
    const acceleration = velocity.clone().sub(this.previousVelocity ?? new Vector3()).divideScalar(dt);
    this.currentVelocity.copy(velocity);
    this.currentAcceleration.copy(acceleration);
    this.previousPosition.copy(this.currentPosition);
    this.previousVelocity = velocity;
  }

  private integrate(dt: number): void {
    for (const state of this.states.values()) {
      const forcePitch =
        this.currentAcceleration.y * state.response.vertical +
        this.currentVelocity.z * state.response.forward +
        Math.sin(this.phase + state.phaseOffset) * state.response.sway * this.activeIntensity;
      const forceYaw =
        this.currentVelocity.x * state.response.lateral +
        Math.cos(this.phase * 0.77 + state.phaseOffset) * state.response.sway * this.activeIntensity;
      const forceRoll =
        this.currentAcceleration.y * state.response.vertical * 0.55 +
        this.currentVelocity.x * state.response.lateral * 0.5 +
        Math.sin(this.phase * 0.91 + state.phaseOffset + 0.35) * state.response.sway * this.activeIntensity;

      // Scale world-space motion into readable local spring deflection while
      // keeping the stiffness/damping pair strongly overdamped.
      const forceScale = 24;
      this.integrateChannel(state.pitch, forcePitch * forceScale, state.response, dt);
      this.integrateChannel(state.yaw, forceYaw * forceScale, state.response, dt);
      this.integrateChannel(state.roll, forceRoll * forceScale, state.response, dt);
    }
  }

  private integrateChannel(
    channel: SpringChannel,
    force: number,
    config: SecondaryResponse,
    dt: number,
  ): void {
    const acceleration = force - config.damping * channel.velocity - config.stiffness * channel.angle;
    channel.velocity = clamp(channel.velocity + acceleration * dt, -12, 12);
    channel.angle = clamp(channel.angle + channel.velocity * dt, -config.maxAngle, config.maxAngle);
  }

  private applyRotations(): void {
    for (const state of this.states.values()) {
      state.bone.rotation.set(state.pitch.angle, state.yaw.angle, state.roll.angle);
    }
  }

  private assertNotDisposed(): void {
    if (this.disposed) throw new Error('Cannot use a disposed secondary-motion controller.');
  }
}
