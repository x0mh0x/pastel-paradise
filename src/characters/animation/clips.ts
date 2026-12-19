import {
  AnimationClip,
  Euler,
  Quaternion,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
} from 'three';

export const PROTAGONIST_CLIP_NAMES = ['idle', 'walk', 'run', 'jump', 'wave', 'celebration'] as const;
export type ProtagonistClipName = (typeof PROTAGONIST_CLIP_NAMES)[number];

export type EulerTuple = readonly [number, number, number];
export type PositionTuple = readonly [number, number, number];

export interface ProtagonistClipSet {
  readonly idle: AnimationClip;
  readonly walk: AnimationClip;
  readonly run: AnimationClip;
  readonly jump: AnimationClip;
  readonly wave: AnimationClip;
  readonly celebration: AnimationClip;
}

function quaternionTrack(
  bone: string,
  times: readonly number[],
  angles: readonly EulerTuple[],
): QuaternionKeyframeTrack {
  if (times.length !== angles.length) throw new Error(`Mismatched quaternion keys for ${bone}.`);
  const values = new Float32Array(times.length * 4);
  const quaternion = new Quaternion();
  const euler = new Euler();
  for (let index = 0; index < times.length; index += 1) {
    const angle = angles[index];
    if (!angle) continue;
    quaternion.setFromEuler(euler.set(angle[0], angle[1], angle[2], 'XYZ'));
    values[index * 4] = quaternion.x;
    values[index * 4 + 1] = quaternion.y;
    values[index * 4 + 2] = quaternion.z;
    values[index * 4 + 3] = quaternion.w;
  }
  return new QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
}

function positionTrack(
  bone: string,
  times: readonly number[],
  positions: readonly PositionTuple[],
): VectorKeyframeTrack {
  if (times.length !== positions.length) throw new Error(`Mismatched position keys for ${bone}.`);
  const values = new Float32Array(times.length * 3);
  for (let index = 0; index < times.length; index += 1) {
    const position = positions[index];
    if (!position) continue;
    values[index * 3] = position[0];
    values[index * 3 + 1] = position[1];
    values[index * 3 + 2] = position[2];
  }
  return new VectorKeyframeTrack(`${bone}.position`, times, values);
}

function sampleTimes(duration: number, keys: number): number[] {
  return Array.from({ length: keys }, (_, index) => (duration * index) / (keys - 1));
}

function sampledQuat(
  bone: string,
  duration: number,
  keys: number,
  evaluate: (time: number, phase: number) => EulerTuple,
): QuaternionKeyframeTrack {
  const times = sampleTimes(duration, keys);
  return quaternionTrack(
    bone,
    times,
    times.map((time) => evaluate(time, (time / duration) * Math.PI * 2)),
  );
}

function sampledPos(
  bone: string,
  duration: number,
  keys: number,
  evaluate: (time: number, phase: number) => PositionTuple,
): VectorKeyframeTrack {
  const times = sampleTimes(duration, keys);
  return positionTrack(
    bone,
    times,
    times.map((time) => evaluate(time, (time / duration) * Math.PI * 2)),
  );
}

function createIdleClip(): AnimationClip {
  const duration = 4;
  const keys = 33;
  const tracks = [
    sampledPos('Pelvis', duration, keys, (_t, p) => [0.008 * Math.sin(p), 0.9 + 0.006 * Math.sin(2 * p), 0]),
    sampledQuat('Pelvis', duration, keys, (_t, p) => [0, 0.015 * Math.sin(p), 0.012 * Math.sin(p)]),
    sampledQuat('Spine', duration, keys, (_t, p) => [0.012 * Math.sin(2 * p + 0.3), 0, -0.008 * Math.sin(p)]),
    sampledQuat('Chest', duration, keys, (_t, p) => [0.018 * Math.sin(2 * p + 0.4), -0.01 * Math.sin(p), -0.006 * Math.sin(p)]),
    sampledQuat('Neck', duration, keys, (_t, p) => [-0.008 * Math.sin(2 * p + 0.4), 0.01 * Math.sin(p + 0.5), 0]),
    sampledQuat('Head', duration, keys, (_t, p) => [0.012 * Math.sin(p + 0.8), 0.035 * Math.sin(p + 0.4), 0.012 * Math.sin(p + 1.1)]),
    sampledQuat('Shoulder_L', duration, keys, (_t, p) => [0, 0, 0.008 * Math.sin(2 * p + 0.3)]),
    sampledQuat('Shoulder_R', duration, keys, (_t, p) => [0, 0, -0.008 * Math.sin(2 * p + 0.3)]),
    sampledQuat('UpperArm_L', duration, keys, (_t, p) => [0.02 * Math.sin(p + 0.2), 0, 0.035 + 0.012 * Math.sin(p)]),
    sampledQuat('UpperArm_R', duration, keys, (_t, p) => [-0.02 * Math.sin(p + 0.2), 0, -0.035 - 0.012 * Math.sin(p)]),
    sampledQuat('Forearm_L', duration, keys, (_t, p) => [-0.14 + 0.02 * Math.sin(p + 0.4), 0, 0]),
    sampledQuat('Forearm_R', duration, keys, (_t, p) => [-0.14 - 0.02 * Math.sin(p + 0.4), 0, 0]),
    sampledQuat('Hand_L', duration, keys, (_t, p) => [0.015 * Math.sin(p + 0.5), 0, 0.012 * Math.sin(p + 0.2)]),
    sampledQuat('Hand_R', duration, keys, (_t, p) => [-0.015 * Math.sin(p + 0.5), 0, -0.012 * Math.sin(p + 0.2)]),
    sampledQuat('UpperLeg_L', duration, keys, () => [-0.012, 0, 0]),
    sampledQuat('UpperLeg_R', duration, keys, () => [-0.012, 0, 0]),
    sampledQuat('LowerLeg_L', duration, keys, () => [0.022, 0, 0]),
    sampledQuat('LowerLeg_R', duration, keys, () => [0.022, 0, 0]),
    sampledQuat('Foot_L', duration, keys, () => [-0.01, 0, 0]),
    sampledQuat('Foot_R', duration, keys, () => [-0.01, 0, 0]),
  ];
  return new AnimationClip('idle', duration, tracks);
}

function createWalkClip(): AnimationClip {
  const duration = 1.0;
  const keys = 25;
  const thighL = (p: number): number => -0.46 * Math.sin(p);
  const thighR = (p: number): number => 0.46 * Math.sin(p);
  const kneeL = (p: number): number => 0.1 + 0.56 * Math.max(0, Math.cos(p));
  const kneeR = (p: number): number => 0.1 + 0.56 * Math.max(0, -Math.cos(p));
  const tracks = [
    sampledPos('Pelvis', duration, keys, (_t, p) => [0.014 * Math.sin(p), 0.9 + 0.018 * Math.cos(2 * p), 0]),
    sampledQuat('Pelvis', duration, keys, (_t, p) => [0.02, -0.065 * Math.sin(p), 0.03 * Math.sin(p)]),
    sampledQuat('Spine', duration, keys, (_t, p) => [0.022, 0.03 * Math.sin(p), -0.018 * Math.sin(p)]),
    sampledQuat('Chest', duration, keys, (_t, p) => [0.028, 0.06 * Math.sin(p), -0.014 * Math.sin(p)]),
    sampledQuat('Neck', duration, keys, (_t, p) => [-0.012, -0.02 * Math.sin(p), 0]),
    sampledQuat('Head', duration, keys, (_t, p) => [-0.022 + 0.01 * Math.cos(2 * p), -0.025 * Math.sin(p), 0.012 * Math.sin(p)]),
    sampledQuat('Shoulder_L', duration, keys, (_t, p) => [0, 0, 0.012 * Math.sin(p)]),
    sampledQuat('Shoulder_R', duration, keys, (_t, p) => [0, 0, 0.012 * Math.sin(p)]),
    sampledQuat('UpperArm_L', duration, keys, (_t, p) => [0.38 * Math.sin(p), 0, 0.06]),
    sampledQuat('UpperArm_R', duration, keys, (_t, p) => [-0.38 * Math.sin(p), 0, -0.06]),
    sampledQuat('Forearm_L', duration, keys, (_t, p) => [-0.32 - 0.16 * Math.max(0, -Math.sin(p)), 0, 0]),
    sampledQuat('Forearm_R', duration, keys, (_t, p) => [-0.32 - 0.16 * Math.max(0, Math.sin(p)), 0, 0]),
    sampledQuat('Hand_L', duration, keys, (_t, p) => [-0.03 + 0.04 * Math.sin(p), 0, 0]),
    sampledQuat('Hand_R', duration, keys, (_t, p) => [-0.03 - 0.04 * Math.sin(p), 0, 0]),
    sampledQuat('UpperLeg_L', duration, keys, (_t, p) => [thighL(p), 0, 0]),
    sampledQuat('UpperLeg_R', duration, keys, (_t, p) => [thighR(p), 0, 0]),
    sampledQuat('LowerLeg_L', duration, keys, (_t, p) => [kneeL(p), 0, 0]),
    sampledQuat('LowerLeg_R', duration, keys, (_t, p) => [kneeR(p), 0, 0]),
    sampledQuat('Foot_L', duration, keys, (_t, p) => [-(thighL(p) + kneeL(p)) * 0.84 + 0.06 * Math.sin(p), 0, 0]),
    sampledQuat('Foot_R', duration, keys, (_t, p) => [-(thighR(p) + kneeR(p)) * 0.84 - 0.06 * Math.sin(p), 0, 0]),
    sampledQuat('Toe_L', duration, keys, (_t, p) => [0.16 * Math.max(0, -Math.sin(p)), 0, 0]),
    sampledQuat('Toe_R', duration, keys, (_t, p) => [0.16 * Math.max(0, Math.sin(p)), 0, 0]),
  ];
  return new AnimationClip('walk', duration, tracks);
}

function createRunClip(): AnimationClip {
  const duration = 0.62;
  const keys = 19;
  const thighL = (p: number): number => -0.78 * Math.sin(p) - 0.06;
  const thighR = (p: number): number => 0.78 * Math.sin(p) - 0.06;
  const kneeL = (p: number): number => 0.2 + 1.08 * Math.max(0, Math.cos(p));
  const kneeR = (p: number): number => 0.2 + 1.08 * Math.max(0, -Math.cos(p));
  const tracks = [
    sampledPos('Pelvis', duration, keys, (_t, p) => [0.012 * Math.sin(p), 0.9 + 0.035 * Math.cos(2 * p), 0]),
    sampledQuat('Pelvis', duration, keys, (_t, p) => [0.06, -0.1 * Math.sin(p), 0.04 * Math.sin(p)]),
    sampledQuat('Spine', duration, keys, (_t, p) => [0.12 + 0.025 * Math.sin(2 * p), 0.05 * Math.sin(p), -0.025 * Math.sin(p)]),
    sampledQuat('Chest', duration, keys, (_t, p) => [0.14 + 0.035 * Math.sin(2 * p + 0.3), 0.12 * Math.sin(p), -0.02 * Math.sin(p)]),
    sampledQuat('Neck', duration, keys, (_t, p) => [-0.08, -0.04 * Math.sin(p), 0]),
    sampledQuat('Head', duration, keys, (_t, p) => [-0.12 + 0.02 * Math.sin(2 * p), -0.05 * Math.sin(p), 0.018 * Math.sin(p)]),
    sampledQuat('Shoulder_L', duration, keys, (_t, p) => [0, 0, 0.02 * Math.sin(p)]),
    sampledQuat('Shoulder_R', duration, keys, (_t, p) => [0, 0, 0.02 * Math.sin(p)]),
    sampledQuat('UpperArm_L', duration, keys, (_t, p) => [0.82 * Math.sin(p) - 0.1, 0, 0.11]),
    sampledQuat('UpperArm_R', duration, keys, (_t, p) => [-0.82 * Math.sin(p) - 0.1, 0, -0.11]),
    sampledQuat('Forearm_L', duration, keys, (_t, p) => [-1.05 - 0.24 * Math.max(0, -Math.sin(p)), 0, 0]),
    sampledQuat('Forearm_R', duration, keys, (_t, p) => [-1.05 - 0.24 * Math.max(0, Math.sin(p)), 0, 0]),
    sampledQuat('Hand_L', duration, keys, (_t, p) => [-0.12 + 0.06 * Math.sin(p), 0, 0]),
    sampledQuat('Hand_R', duration, keys, (_t, p) => [-0.12 - 0.06 * Math.sin(p), 0, 0]),
    sampledQuat('UpperLeg_L', duration, keys, (_t, p) => [thighL(p), 0, 0]),
    sampledQuat('UpperLeg_R', duration, keys, (_t, p) => [thighR(p), 0, 0]),
    sampledQuat('LowerLeg_L', duration, keys, (_t, p) => [kneeL(p), 0, 0]),
    sampledQuat('LowerLeg_R', duration, keys, (_t, p) => [kneeR(p), 0, 0]),
    sampledQuat('Foot_L', duration, keys, (_t, p) => [-(thighL(p) + kneeL(p)) * 0.78 + 0.1 * Math.sin(p), 0, 0]),
    sampledQuat('Foot_R', duration, keys, (_t, p) => [-(thighR(p) + kneeR(p)) * 0.78 - 0.1 * Math.sin(p), 0, 0]),
    sampledQuat('Toe_L', duration, keys, (_t, p) => [0.22 * Math.max(0, -Math.sin(p)), 0, 0]),
    sampledQuat('Toe_R', duration, keys, (_t, p) => [0.22 * Math.max(0, Math.sin(p)), 0, 0]),
  ];
  return new AnimationClip('run', duration, tracks);
}

function createJumpClip(): AnimationClip {
  const times = [0, 0.18, 0.32, 0.5, 0.68, 0.86, 1.0, 1.18, 1.35];
  const tracks = [
    positionTrack('Root', times, [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0.05, 0],
      [0, 0.24, 0],
      [0, 0.36, 0],
      [0, 0.24, 0],
      [0, 0.02, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    positionTrack('Pelvis', times, [
      [0, 0.9, 0],
      [0, 0.8, 0],
      [0, 0.91, 0],
      [0, 0.92, 0],
      [0, 0.9, 0],
      [0, 0.92, 0],
      [0, 0.8, 0],
      [0, 0.87, 0],
      [0, 0.9, 0],
    ]),
    quaternionTrack('Pelvis', times, [
      [0, 0, 0],
      [0.06, 0, 0],
      [-0.02, 0, 0],
      [-0.04, 0, 0],
      [0, 0, 0],
      [0.02, 0, 0],
      [0.07, 0, 0],
      [0.02, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Spine', times, [
      [0, 0, 0],
      [0.2, 0, 0],
      [-0.03, 0, 0],
      [-0.06, 0, 0],
      [-0.02, 0, 0],
      [0.06, 0, 0],
      [0.22, 0, 0],
      [0.05, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Chest', times, [
      [0, 0, 0],
      [0.17, 0, 0],
      [-0.05, 0, 0],
      [-0.08, 0, 0],
      [-0.02, 0, 0],
      [0.05, 0, 0],
      [0.18, 0, 0],
      [0.04, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Head', times, [
      [0, 0, 0],
      [-0.1, 0, 0],
      [0.03, 0, 0],
      [0.06, 0, 0],
      [0.02, 0, 0],
      [-0.03, 0, 0],
      [-0.12, 0, 0],
      [-0.02, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('UpperArm_L', times, [
      [0.02, 0, 0.04],
      [0.65, 0, 0.1],
      [-1.9, 0, 0.15],
      [-2.35, 0, 0.18],
      [-2.15, 0, 0.25],
      [-1.2, 0, 0.35],
      [-0.35, 0, 0.55],
      [0.08, 0, 0.12],
      [0.02, 0, 0.04],
    ]),
    quaternionTrack('UpperArm_R', times, [
      [0.02, 0, -0.04],
      [0.65, 0, -0.1],
      [-1.9, 0, -0.15],
      [-2.35, 0, -0.18],
      [-2.15, 0, -0.25],
      [-1.2, 0, -0.35],
      [-0.35, 0, -0.55],
      [0.08, 0, -0.12],
      [0.02, 0, -0.04],
    ]),
    quaternionTrack('Forearm_L', times, [
      [-0.14, 0, 0],
      [-0.35, 0, 0],
      [-0.25, 0, 0],
      [-0.15, 0, 0],
      [-0.2, 0, 0],
      [-0.35, 0, 0],
      [-0.55, 0, 0],
      [-0.2, 0, 0],
      [-0.14, 0, 0],
    ]),
    quaternionTrack('Forearm_R', times, [
      [-0.14, 0, 0],
      [-0.35, 0, 0],
      [-0.25, 0, 0],
      [-0.15, 0, 0],
      [-0.2, 0, 0],
      [-0.35, 0, 0],
      [-0.55, 0, 0],
      [-0.2, 0, 0],
      [-0.14, 0, 0],
    ]),
    quaternionTrack('UpperLeg_L', times, [
      [-0.01, 0, 0],
      [-0.62, 0, 0],
      [0.04, 0, 0],
      [-0.08, 0, 0],
      [-0.28, 0, 0],
      [-0.12, 0, 0],
      [-0.55, 0, 0],
      [-0.15, 0, 0],
      [-0.01, 0, 0],
    ]),
    quaternionTrack('UpperLeg_R', times, [
      [-0.01, 0, 0],
      [-0.62, 0, 0],
      [0.04, 0, 0],
      [-0.08, 0, 0],
      [-0.28, 0, 0],
      [-0.12, 0, 0],
      [-0.55, 0, 0],
      [-0.15, 0, 0],
      [-0.01, 0, 0],
    ]),
    quaternionTrack('LowerLeg_L', times, [
      [0.02, 0, 0],
      [1.08, 0, 0],
      [0.06, 0, 0],
      [0.32, 0, 0],
      [0.55, 0, 0],
      [0.22, 0, 0],
      [1.0, 0, 0],
      [0.22, 0, 0],
      [0.02, 0, 0],
    ]),
    quaternionTrack('LowerLeg_R', times, [
      [0.02, 0, 0],
      [1.08, 0, 0],
      [0.06, 0, 0],
      [0.32, 0, 0],
      [0.55, 0, 0],
      [0.22, 0, 0],
      [1.0, 0, 0],
      [0.22, 0, 0],
      [0.02, 0, 0],
    ]),
    quaternionTrack('Foot_L', times, [
      [0, 0, 0],
      [-0.46, 0, 0],
      [0.25, 0, 0],
      [0.35, 0, 0],
      [0.25, 0, 0],
      [0.05, 0, 0],
      [-0.42, 0, 0],
      [-0.08, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Foot_R', times, [
      [0, 0, 0],
      [-0.46, 0, 0],
      [0.25, 0, 0],
      [0.35, 0, 0],
      [0.25, 0, 0],
      [0.05, 0, 0],
      [-0.42, 0, 0],
      [-0.08, 0, 0],
      [0, 0, 0],
    ]),
  ];
  return new AnimationClip('jump', 1.35, tracks);
}

function createWaveClip(): AnimationClip {
  const duration = 1.2;
  const keys = 29;
  const wave = (p: number, lag = 0): number => Math.sin(2 * p + lag);
  const tracks = [
    sampledPos('Pelvis', duration, keys, (_t, p) => [-0.012 + 0.005 * Math.sin(p), 0.9 + 0.006 * Math.sin(2 * p), 0]),
    sampledQuat('Pelvis', duration, keys, (_t, p) => [0, 0.03 * Math.sin(p), -0.015 + 0.01 * Math.sin(p)]),
    sampledQuat('Spine', duration, keys, (_t, p) => [0.02, -0.035, 0.025 + 0.01 * Math.sin(p)]),
    sampledQuat('Chest', duration, keys, (_t, p) => [0.025, -0.055 + 0.02 * Math.sin(p), 0.03 + 0.012 * Math.sin(p)]),
    sampledQuat('Neck', duration, keys, () => [0.01, -0.04, 0.02]),
    sampledQuat('Head', duration, keys, (_t, p) => [-0.02 + 0.018 * Math.sin(2 * p + 0.2), -0.1 + 0.025 * Math.sin(p), 0.075 + 0.02 * Math.sin(2 * p)]),
    sampledQuat('Shoulder_R', duration, keys, (_t, p) => [0, 0, -0.08 + 0.025 * wave(p, 0.2)]),
    sampledQuat('UpperArm_R', duration, keys, (_t, p) => [-0.12, 0.05, -2.0 + 0.06 * wave(p, 0.3)]),
    sampledQuat('Forearm_R', duration, keys, (_t, p) => [0, 0.12, -0.9 + 0.24 * wave(p)]),
    sampledQuat('Hand_R', duration, keys, (_t, p) => [0.04, 0.06, 0.26 * wave(p, 0.55)]),
    sampledQuat('UpperArm_L', duration, keys, (_t, p) => [0.02 * Math.sin(p), 0, 0.08 + 0.02 * Math.sin(p)]),
    sampledQuat('Forearm_L', duration, keys, (_t, p) => [-0.22 + 0.03 * Math.sin(p), 0, 0]),
    sampledQuat('Hand_L', duration, keys, (_t, p) => [-0.02 * Math.sin(p), 0, 0]),
    sampledQuat('UpperLeg_L', duration, keys, () => [-0.02, 0, 0.02]),
    sampledQuat('UpperLeg_R', duration, keys, () => [-0.02, 0, -0.02]),
    sampledQuat('LowerLeg_L', duration, keys, () => [0.04, 0, 0]),
    sampledQuat('LowerLeg_R', duration, keys, () => [0.04, 0, 0]),
    sampledQuat('Foot_L', duration, keys, () => [-0.02, 0, 0]),
    sampledQuat('Foot_R', duration, keys, () => [-0.02, 0, 0]),
  ];
  return new AnimationClip('wave', duration, tracks);
}

function createCelebrationClip(): AnimationClip {
  const times = [0, 0.2, 0.42, 0.62, 0.84, 1.04, 1.28, 1.56, 1.8, 2.0];
  const tracks = [
    positionTrack('Root', times, [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0.11, 0],
      [0, 0, 0],
      [0, 0.085, 0],
      [0, 0, 0],
      [0, 0.045, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    positionTrack('Pelvis', times, [
      [0, 0.9, 0],
      [0, 0.82, 0],
      [0, 0.91, 0],
      [0, 0.84, 0],
      [0, 0.91, 0],
      [0, 0.84, 0],
      [0, 0.89, 0],
      [0, 0.86, 0],
      [0, 0.9, 0],
      [0, 0.9, 0],
    ]),
    quaternionTrack('Pelvis', times, [
      [0, 0, 0],
      [0.04, 0.06, 0],
      [-0.02, -0.06, 0.04],
      [0.03, 0.08, -0.04],
      [-0.02, -0.08, 0.04],
      [0.03, 0.07, -0.03],
      [-0.01, -0.04, 0.02],
      [0.02, 0.03, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Spine', times, [
      [0, 0, 0],
      [0.08, 0.06, 0],
      [-0.05, -0.08, 0.03],
      [0.06, 0.1, -0.03],
      [-0.05, -0.1, 0.03],
      [0.06, 0.08, -0.03],
      [-0.02, -0.04, 0.01],
      [0.03, 0.03, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Chest', times, [
      [0, 0, 0],
      [0.06, 0.08, 0],
      [-0.07, -0.1, 0.03],
      [0.08, 0.12, -0.03],
      [-0.07, -0.12, 0.03],
      [0.08, 0.1, -0.03],
      [-0.02, -0.05, 0.01],
      [0.03, 0.03, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Head', times, [
      [0, 0, 0],
      [-0.04, -0.05, 0],
      [-0.08, 0.08, 0.06],
      [-0.03, -0.08, -0.05],
      [-0.08, 0.08, 0.06],
      [-0.03, -0.08, -0.05],
      [-0.04, 0.04, 0.03],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('UpperArm_L', times, [
      [0.02, 0, 0.04],
      [0.2, 0, 0.3],
      [-0.1, 0, 2.3],
      [-0.08, 0, 2.15],
      [-0.1, 0, 2.42],
      [-0.08, 0, 2.2],
      [-0.06, 0, 2.28],
      [0.08, 0, 0.65],
      [0.03, 0, 0.12],
      [0.02, 0, 0.04],
    ]),
    quaternionTrack('UpperArm_R', times, [
      [0.02, 0, -0.04],
      [0.2, 0, -0.3],
      [-0.1, 0, -2.3],
      [-0.08, 0, -2.42],
      [-0.1, 0, -2.15],
      [-0.08, 0, -2.2],
      [-0.06, 0, -2.3],
      [0.08, 0, -0.65],
      [0.03, 0, -0.12],
      [0.02, 0, -0.04],
    ]),
    quaternionTrack('Forearm_L', times, [
      [-0.14, 0, 0],
      [-0.3, 0, 0],
      [-0.22, 0, 0.12],
      [-0.3, 0, 0],
      [-0.18, 0, 0.16],
      [-0.3, 0, 0],
      [-0.22, 0, 0.1],
      [-0.32, 0, 0],
      [-0.16, 0, 0],
      [-0.14, 0, 0],
    ]),
    quaternionTrack('Forearm_R', times, [
      [-0.14, 0, 0],
      [-0.3, 0, 0],
      [-0.22, 0, -0.12],
      [-0.3, 0, 0],
      [-0.18, 0, -0.16],
      [-0.3, 0, 0],
      [-0.22, 0, -0.1],
      [-0.32, 0, 0],
      [-0.16, 0, 0],
      [-0.14, 0, 0],
    ]),
    quaternionTrack('Hand_L', times, [
      [0, 0, 0],
      [0, 0, 0.1],
      [0, 0, 0.18],
      [0, 0, 0.05],
      [0, 0, 0.2],
      [0, 0, 0.05],
      [0, 0, 0.12],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Hand_R', times, [
      [0, 0, 0],
      [0, 0, -0.1],
      [0, 0, -0.18],
      [0, 0, -0.05],
      [0, 0, -0.2],
      [0, 0, -0.05],
      [0, 0, -0.12],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('UpperLeg_L', times, [
      [-0.01, 0, 0],
      [-0.38, 0, 0],
      [-0.05, 0, 0],
      [-0.34, 0, 0],
      [-0.04, 0, 0],
      [-0.34, 0, 0],
      [-0.12, 0, 0],
      [-0.26, 0, 0],
      [-0.06, 0, 0],
      [-0.01, 0, 0],
    ]),
    quaternionTrack('UpperLeg_R', times, [
      [-0.01, 0, 0],
      [-0.38, 0, 0],
      [-0.05, 0, 0],
      [-0.34, 0, 0],
      [-0.04, 0, 0],
      [-0.34, 0, 0],
      [-0.12, 0, 0],
      [-0.26, 0, 0],
      [-0.06, 0, 0],
      [-0.01, 0, 0],
    ]),
    quaternionTrack('LowerLeg_L', times, [
      [0.02, 0, 0],
      [0.68, 0, 0],
      [0.08, 0, 0],
      [0.62, 0, 0],
      [0.08, 0, 0],
      [0.62, 0, 0],
      [0.25, 0, 0],
      [0.48, 0, 0],
      [0.1, 0, 0],
      [0.02, 0, 0],
    ]),
    quaternionTrack('LowerLeg_R', times, [
      [0.02, 0, 0],
      [0.68, 0, 0],
      [0.08, 0, 0],
      [0.62, 0, 0],
      [0.08, 0, 0],
      [0.62, 0, 0],
      [0.25, 0, 0],
      [0.48, 0, 0],
      [0.1, 0, 0],
      [0.02, 0, 0],
    ]),
    quaternionTrack('Foot_L', times, [
      [0, 0, 0],
      [-0.3, 0, 0],
      [0.15, 0, 0],
      [-0.28, 0, 0],
      [0.15, 0, 0],
      [-0.28, 0, 0],
      [-0.1, 0, 0],
      [-0.22, 0, 0],
      [-0.04, 0, 0],
      [0, 0, 0],
    ]),
    quaternionTrack('Foot_R', times, [
      [0, 0, 0],
      [-0.3, 0, 0],
      [0.15, 0, 0],
      [-0.28, 0, 0],
      [0.15, 0, 0],
      [-0.28, 0, 0],
      [-0.1, 0, 0],
      [-0.22, 0, 0],
      [-0.04, 0, 0],
      [0, 0, 0],
    ]),
  ];
  return new AnimationClip('celebration', 2.0, tracks);
}

export function createProtagonistAnimationClips(): ProtagonistClipSet {
  return Object.freeze({
    idle: createIdleClip(),
    walk: createWalkClip(),
    run: createRunClip(),
    jump: createJumpClip(),
    wave: createWaveClip(),
    celebration: createCelebrationClip(),
  });
}
