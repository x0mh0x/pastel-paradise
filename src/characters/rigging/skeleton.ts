import { Bone, Matrix4, Skeleton, Vector3 } from 'three';
import { HEAD_CENTER_Y } from '../protagonist/head';
import { PROTAGONIST_PROPORTIONS } from '../protagonist/proportions';

export type HandSide = 'L' | 'R';

export interface BoneDefinition {
  readonly name: string;
  readonly parent: string | null;
  readonly head: Vector3;
  readonly tail: Vector3;
}

export interface BoneSegment {
  readonly head: Vector3;
  readonly tail: Vector3;
}

export interface ProtagonistSkeleton {
  readonly rootBone: Bone;
  readonly bones: readonly Bone[];
  readonly boneMap: ReadonlyMap<string, Bone>;
  readonly boneIndex: ReadonlyMap<string, number>;
  readonly segments: ReadonlyMap<string, BoneSegment>;
  readonly skeleton: Skeleton;
  readonly handWorldMatrices: Readonly<Record<HandSide, Matrix4>>;
  readonly handInverseMatrices: Readonly<Record<HandSide, Matrix4>>;
}

export interface FingerChainLocal {
  readonly name: 'Thumb' | 'Index' | 'Middle' | 'Ring' | 'Pinky';
  readonly base: Vector3;
  readonly mid: Vector3;
  readonly tip: Vector3;
}

/** Local hand-space rest chains matching the M2 finger geometry. */
export function getFingerChains(side: -1 | 1): readonly FingerChainLocal[] {
  const curl = (amount: number) => -side * amount;
  return [
    {
      name: 'Thumb',
      base: new Vector3(curl(0.002), -0.031, 0.031),
      mid: new Vector3(curl(0.011), -0.067, 0.061),
      tip: new Vector3(curl(0.015), -0.084, 0.063),
    },
    {
      name: 'Index',
      base: new Vector3(0, -0.075, 0.026),
      mid: new Vector3(curl(0.0125), -0.075 - 0.067 * 0.7, 0.026 + 0.006 * 0.8),
      tip: new Vector3(curl(0.018), -0.075 - 0.067 * 0.96, 0.026 + 0.006),
    },
    {
      name: 'Middle',
      base: new Vector3(0, -0.075, 0.008),
      mid: new Vector3(curl(0.0125), -0.075 - 0.075 * 0.7, 0.008 + 0.009 * 0.8),
      tip: new Vector3(curl(0.018), -0.075 - 0.075 * 0.96, 0.008 + 0.009),
    },
    {
      name: 'Ring',
      base: new Vector3(0, -0.075, -0.011),
      mid: new Vector3(curl(0.0125), -0.075 - 0.068 * 0.7, -0.011 + 0.006 * 0.8),
      tip: new Vector3(curl(0.018), -0.075 - 0.068 * 0.96, -0.011 + 0.006),
    },
    {
      name: 'Pinky',
      base: new Vector3(0, -0.079, -0.029),
      mid: new Vector3(curl(0.0125), -0.079 - 0.056 * 0.7, -0.029 + 0.003 * 0.8),
      tip: new Vector3(curl(0.018), -0.079 - 0.056 * 0.96, -0.029 + 0.003),
    },
  ];
}

function v(x: number, y: number, z: number): Vector3 {
  return new Vector3(x, y, z);
}

function worldFromHand(handMatrix: Matrix4, local: Vector3): Vector3 {
  return local.clone().applyMatrix4(handMatrix);
}

/**
 * Builds the reusable Mira Sunwake skeleton. Joint positions are expressed in
 * character-root rest space; all bones start with identity local rotation.
 */
export function createProtagonistSkeleton(
  handWorldMatrices: Readonly<Record<HandSide, Matrix4>>,
): ProtagonistSkeleton {
  const definitions: BoneDefinition[] = [];
  const add = (name: string, parent: string | null, head: Vector3, tail: Vector3): void => {
    definitions.push({ name, parent, head, tail });
  };

  add('Root', null, v(0, 0, 0), v(0, 0.18, 0));
  add('Pelvis', 'Root', v(0, 0.9, 0), v(0, 1.0, 0));
  add('Spine', 'Pelvis', v(0, 1.0, 0), v(0, 1.16, 0));
  add('Chest', 'Spine', v(0, 1.16, 0), v(0, 1.31, 0));
  add('Neck', 'Chest', v(0, 1.31, 0), v(0, 1.405, 0));
  add('Head', 'Neck', v(0, 1.405, 0), v(0, HEAD_CENTER_Y + 0.18, 0));

  for (const side of [-1, 1] as const) {
    const suffix: HandSide = side === 1 ? 'L' : 'R';
    const shoulder = v(side * PROTAGONIST_PROPORTIONS.shoulderX, PROTAGONIST_PROPORTIONS.shoulderY, 0);
    const elbow = v(side * PROTAGONIST_PROPORTIONS.elbow.x, PROTAGONIST_PROPORTIONS.elbow.y, PROTAGONIST_PROPORTIONS.elbow.z);
    const wrist = v(side * PROTAGONIST_PROPORTIONS.wrist.x, PROTAGONIST_PROPORTIONS.wrist.y, PROTAGONIST_PROPORTIONS.wrist.z);
    const handMatrix = handWorldMatrices[suffix];
    const handTail = worldFromHand(handMatrix, v(0, -0.075, 0));

    add(`Shoulder_${suffix}`, 'Chest', v(side * 0.055, 1.285, 0), shoulder);
    add(`UpperArm_${suffix}`, `Shoulder_${suffix}`, shoulder, elbow);
    add(`Forearm_${suffix}`, `UpperArm_${suffix}`, elbow, wrist);
    add(`Hand_${suffix}`, `Forearm_${suffix}`, wrist, handTail);

    for (const chain of getFingerChains(side)) {
      const base = worldFromHand(handMatrix, chain.base);
      const mid = worldFromHand(handMatrix, chain.mid);
      const tip = worldFromHand(handMatrix, chain.tip);
      add(`${chain.name}1_${suffix}`, `Hand_${suffix}`, base, mid);
      add(`${chain.name}2_${suffix}`, `${chain.name}1_${suffix}`, mid, tip);
    }

    const hip = v(side * PROTAGONIST_PROPORTIONS.hipX, PROTAGONIST_PROPORTIONS.hipY, 0);
    const knee = v(side * PROTAGONIST_PROPORTIONS.knee.x, PROTAGONIST_PROPORTIONS.knee.y, PROTAGONIST_PROPORTIONS.knee.z);
    const ankle = v(side * PROTAGONIST_PROPORTIONS.ankle.x, PROTAGONIST_PROPORTIONS.ankle.y, PROTAGONIST_PROPORTIONS.ankle.z);
    const ball = v(side * (PROTAGONIST_PROPORTIONS.ankle.x + 0.006), 0.058, 0.115);
    const toeTip = v(side * (PROTAGONIST_PROPORTIONS.ankle.x + 0.022), 0.048, 0.215);
    add(`UpperLeg_${suffix}`, 'Pelvis', hip, knee);
    add(`LowerLeg_${suffix}`, `UpperLeg_${suffix}`, knee, ankle);
    add(`Foot_${suffix}`, `LowerLeg_${suffix}`, ankle, ball);
    add(`Toe_${suffix}`, `Foot_${suffix}`, ball, toeTip);
  }

  const tie = v(0.172, HEAD_CENTER_Y + 0.145, -0.032);
  const ponyMidHead = v(0.248, HEAD_CENTER_Y + 0.19, -0.06);
  const ponyTipHead = v(0.3, HEAD_CENTER_Y + 0.1, -0.08);
  const ponyTail = v(0.27, HEAD_CENTER_Y - 0.045, -0.055);
  add('PonytailBase', 'Head', tie, ponyMidHead);
  add('PonytailMid', 'PonytailBase', ponyMidHead, ponyTipHead);
  add('PonytailTip', 'PonytailMid', ponyTipHead, ponyTail);

  add('RibbonBow', 'PonytailBase', v(0.204, HEAD_CENTER_Y + 0.165, -0.004), v(0.244, HEAD_CENTER_Y + 0.2, 0));
  add('RibbonTailL', 'PonytailBase', v(0.205, HEAD_CENTER_Y + 0.145, 0.016), v(0.221, HEAD_CENTER_Y - 0.07, 0.032));
  add('RibbonTailR', 'PonytailBase', v(0.19, HEAD_CENTER_Y + 0.14, 0.021), v(0.186, HEAD_CENTER_Y - 0.087, 0.04));

  add('SkirtFront', 'Pelvis', v(0, 0.995, 0.075), v(0, 0.7, 0.2));
  add('SkirtBack', 'Pelvis', v(0, 0.995, -0.075), v(0, 0.7, -0.2));
  add('SkirtLeft', 'Pelvis', v(0.11, 0.995, 0), v(0.25, 0.7, 0));
  add('SkirtRight', 'Pelvis', v(-0.11, 0.995, 0), v(-0.25, 0.7, 0));

  add('ScarfTailL', 'Chest', v(-0.008, 1.292, 0.105), v(0.018, 1.17, 0.16));
  add('ScarfTailR', 'Chest', v(-0.038, 1.292, 0.105), v(-0.058, 1.17, 0.16));
  add('Pouch', 'Pelvis', v(0.188, 1.005, 0.03), v(0.188, 0.84, 0.03));
  add('Charm', 'Pelvis', v(-0.162, 0.982, 0.03), v(-0.162, 0.88, 0.03));

  const boneMap = new Map<string, Bone>();
  const boneIndex = new Map<string, number>();
  const segments = new Map<string, BoneSegment>();
  const bones: Bone[] = [];
  for (const [index, definition] of definitions.entries()) {
    const bone = new Bone();
    bone.name = definition.name;
    const parent = definition.parent ? boneMap.get(definition.parent) : undefined;
    if (definition.parent && !parent) throw new Error(`Missing parent bone ${definition.parent}.`);
    if (parent) {
      const parentDefinition = definitions.find((candidate) => candidate.name === definition.parent);
      if (!parentDefinition) throw new Error(`Missing parent definition ${definition.parent}.`);
      bone.position.copy(definition.head).sub(parentDefinition.head);
      parent.add(bone);
    } else {
      bone.position.copy(definition.head);
    }
    boneMap.set(definition.name, bone);
    boneIndex.set(definition.name, index);
    segments.set(definition.name, { head: definition.head.clone(), tail: definition.tail.clone() });
    bones.push(bone);
  }

  const rootBone = bones[0];
  if (!rootBone) throw new Error('Protagonist skeleton has no root bone.');
  rootBone.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const handInverseMatrices: Record<HandSide, Matrix4> = {
    L: handWorldMatrices.L.clone().invert(),
    R: handWorldMatrices.R.clone().invert(),
  };
  return {
    rootBone,
    bones,
    boneMap,
    boneIndex,
    segments,
    skeleton,
    handWorldMatrices: { L: handWorldMatrices.L.clone(), R: handWorldMatrices.R.clone() },
    handInverseMatrices,
  };
}

export function getBoneNames(skeleton: ProtagonistSkeleton): readonly string[] {
  return skeleton.bones.map((bone) => bone.name);
}
