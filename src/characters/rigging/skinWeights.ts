import {
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import { clamp, smoothstep } from '../../utilities/math';
import { getFingerChains, type HandSide, type ProtagonistSkeleton } from './skeleton';

export type SkinRegion =
  | 'head'
  | 'neck'
  | 'torso'
  | 'arm_L'
  | 'arm_R'
  | 'hand_L'
  | 'hand_R'
  | 'leg_L'
  | 'leg_R'
  | 'boot_L'
  | 'boot_R'
  | 'skirt'
  | 'scarf'
  | 'ponytail'
  | 'ribbon'
  | 'pouch'
  | 'charm';

export type WeightMap = Map<string, number>;

export interface NormalizedInfluence {
  readonly bone: string;
  readonly weight: number;
}

function add(map: WeightMap, bone: string, weight: number): void {
  if (!(weight > 0)) return;
  map.set(bone, (map.get(bone) ?? 0) + weight);
}

/** Sorts, trims to four influences, clamps negatives, and renormalizes to 1. */
export function normalizeWeightMap(map: WeightMap, maxInfluences = 4): NormalizedInfluence[] {
  const entries = [...map.entries()]
    .filter(([, weight]) => Number.isFinite(weight) && weight > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxInfluences);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (!(total > 0)) return [{ bone: 'Root', weight: 1 }];
  return entries.map(([bone, weight]) => ({ bone, weight: weight / total }));
}

function distanceToSegment(point: Vector3, a: Vector3, b: Vector3): { distance: number; t: number } {
  const ab = b.clone().sub(a);
  const lengthSq = ab.lengthSq();
  const t = lengthSq > 1e-12 ? clamp(point.clone().sub(a).dot(ab) / lengthSq, 0, 1) : 0;
  const closest = a.clone().addScaledVector(ab, t);
  return { distance: point.distanceTo(closest), t };
}

function weightsByBoneDistance(
  point: Vector3,
  skeleton: ProtagonistSkeleton,
  boneNames: readonly string[],
  power = 3,
  maxInfluences = 3,
): WeightMap {
  const map: WeightMap = new Map();
  for (const bone of boneNames) {
    const segment = skeleton.segments.get(bone);
    if (!segment) continue;
    const { distance } = distanceToSegment(point, segment.head, segment.tail);
    add(map, bone, 1 / (distance ** power + 1e-6));
  }
  const normalized = normalizeWeightMap(map, maxInfluences);
  const result: WeightMap = new Map();
  for (const entry of normalized) result.set(entry.bone, entry.weight);
  return result;
}

function torsoWeights(point: Vector3): WeightMap {
  const y = point.y;
  const map: WeightMap = new Map();
  if (y <= 0.96) {
    add(map, 'Pelvis', 1);
  } else if (y < 1.07) {
    const t = smoothstep(0.96, 1.07, y);
    add(map, 'Pelvis', 1 - t);
    add(map, 'Spine', t);
  } else if (y < 1.19) {
    const t = smoothstep(1.07, 1.19, y);
    add(map, 'Spine', 1 - t);
    add(map, 'Chest', t);
  } else {
    add(map, 'Chest', 1);
  }
  return map;
}

function neckWeights(point: Vector3): WeightMap {
  const y = point.y;
  const map: WeightMap = new Map();
  if (y <= 1.325) {
    const t = smoothstep(1.285, 1.325, y);
    add(map, 'Chest', 1 - t);
    add(map, 'Neck', t);
  } else {
    const t = smoothstep(1.33, 1.415, y);
    add(map, 'Neck', 1 - t);
    add(map, 'Head', t);
  }
  return map;
}

function closestOnChain(point: Vector3, base: Vector3, mid: Vector3, tip: Vector3): { distance: number; progress: number } {
  const first = distanceToSegment(point, base, mid);
  const second = distanceToSegment(point, mid, tip);
  const firstLength = base.distanceTo(mid);
  const secondLength = mid.distanceTo(tip);
  const total = firstLength + secondLength;
  if (first.distance <= second.distance) {
    return { distance: first.distance, progress: total > 0 ? (first.t * firstLength) / total : 0 };
  }
  return {
    distance: second.distance,
    progress: total > 0 ? (firstLength + second.t * secondLength) / total : 1,
  };
}

function handWeights(point: Vector3, skeleton: ProtagonistSkeleton, suffix: HandSide): WeightMap {
  const side = suffix === 'L' ? 1 : -1;
  const local = point.clone().applyMatrix4(skeleton.handInverseMatrices[suffix]);
  let best: { chain: ReturnType<typeof getFingerChains>[number]; distance: number; progress: number } | null = null;
  for (const chain of getFingerChains(side)) {
    const closest = closestOnChain(local, chain.base, chain.mid, chain.tip);
    if (!best || closest.distance < best.distance) best = { chain, ...closest };
  }
  const threshold = best?.chain.name === 'Thumb' ? 0.022 : 0.0185;
  if (!best || best.distance > threshold) return new Map([['Hand_' + suffix, 1]]);
  const baseBlend = smoothstep(0, 0.16, best.progress);
  const jointBlend = smoothstep(0.32, 0.68, best.progress);
  const map: WeightMap = new Map();
  add(map, `Hand_${suffix}`, 1 - baseBlend);
  add(map, `${best.chain.name}1_${suffix}`, baseBlend * (1 - jointBlend));
  add(map, `${best.chain.name}2_${suffix}`, baseBlend * jointBlend);
  return map;
}

function bootWeights(point: Vector3, suffix: HandSide): WeightMap {
  const map: WeightMap = new Map();
  const lowerWeight = smoothstep(0.13, 0.235, point.y);
  const toeWeight = smoothstep(0.1, 0.19, point.z) * (1 - smoothstep(0.12, 0.18, point.y));
  const footWeight = Math.max(0, 1 - lowerWeight - toeWeight);
  add(map, `LowerLeg_${suffix}`, lowerWeight);
  add(map, `Toe_${suffix}`, toeWeight);
  add(map, `Foot_${suffix}`, footWeight);
  return map;
}

function skirtWeights(point: Vector3): WeightMap {
  const sway = smoothstep(0.985, 0.7, point.y);
  const map: WeightMap = new Map();
  add(map, 'Pelvis', 1 - sway);
  if (sway <= 0) return map;
  const x = point.x;
  const z = point.z - 0.006;
  const length = Math.hypot(x, z) || 1;
  const dx = x / length;
  const dz = z / length;
  const directional: readonly [string, number][] = [
    ['SkirtFront', Math.max(0, dz)],
    ['SkirtBack', Math.max(0, -dz)],
    ['SkirtLeft', Math.max(0, dx)],
    ['SkirtRight', Math.max(0, -dx)],
  ];
  const powered = directional.map(([bone, value]) => [bone, value ** 2] as const);
  const total = powered.reduce((sum, [, value]) => sum + value, 0) || 1;
  for (const [bone, value] of powered) add(map, bone, sway * (value / total));
  return map;
}

function scarfWeights(point: Vector3): WeightMap {
  const map: WeightMap = new Map();
  if (point.y >= 1.288) {
    add(map, 'Chest', 0.45);
    add(map, 'Neck', 0.55);
    return map;
  }
  const tail = smoothstep(1.3, 1.235, point.y);
  add(map, 'Chest', 1 - tail);
  add(map, point.x >= -0.022 ? 'ScarfTailL' : 'ScarfTailR', tail);
  return map;
}

function ribbonWeights(point: Vector3, skeleton: ProtagonistSkeleton): WeightMap {
  // Gold leaf hairpins stay rigid to the head.
  if (point.x < 0.0) return new Map([['Head', 1]]);
  const streamer = point.y < 1.708 && point.z > 0.019;
  if (streamer) {
    const left = skeleton.segments.get('RibbonTailL');
    const right = skeleton.segments.get('RibbonTailR');
    if (left && right) {
      const dl = distanceToSegment(point, left.head, left.tail).distance;
      const dr = distanceToSegment(point, right.head, right.tail).distance;
      return new Map([[dl <= dr ? 'RibbonTailL' : 'RibbonTailR', 1]]);
    }
  }
  return new Map([['RibbonBow', 1]]);
}

export function computeRegionWeights(
  point: Vector3,
  region: SkinRegion,
  skeleton: ProtagonistSkeleton,
): WeightMap {
  switch (region) {
    case 'head':
      return new Map([['Head', 1]]);
    case 'neck':
      return neckWeights(point);
    case 'torso':
      return torsoWeights(point);
    case 'arm_L':
      return weightsByBoneDistance(point, skeleton, ['Shoulder_L', 'UpperArm_L', 'Forearm_L', 'Hand_L'], 4, 3);
    case 'arm_R':
      return weightsByBoneDistance(point, skeleton, ['Shoulder_R', 'UpperArm_R', 'Forearm_R', 'Hand_R'], 4, 3);
    case 'hand_L':
      return handWeights(point, skeleton, 'L');
    case 'hand_R':
      return handWeights(point, skeleton, 'R');
    case 'leg_L':
      return weightsByBoneDistance(point, skeleton, ['UpperLeg_L', 'LowerLeg_L', 'Foot_L'], 4, 3);
    case 'leg_R':
      return weightsByBoneDistance(point, skeleton, ['UpperLeg_R', 'LowerLeg_R', 'Foot_R'], 4, 3);
    case 'boot_L':
      return bootWeights(point, 'L');
    case 'boot_R':
      return bootWeights(point, 'R');
    case 'skirt':
      return skirtWeights(point);
    case 'scarf':
      return scarfWeights(point);
    case 'ponytail':
      return weightsByBoneDistance(point, skeleton, ['PonytailBase', 'PonytailMid', 'PonytailTip'], 3, 3);
    case 'ribbon':
      return ribbonWeights(point, skeleton);
    case 'pouch':
      return new Map([['Pouch', 1]]);
    case 'charm':
      return new Map([['Charm', 1]]);
  }
}

export interface SkinBindingStats {
  readonly maxInfluences: number;
  readonly minWeightSum: number;
  readonly maxWeightSum: number;
  readonly invalidIndices: number;
}

/** Adds skinIndex/skinWeight attributes to baked geometry for a region. */
export function assignSkinAttributes(
  geometry: BufferGeometry,
  skeleton: ProtagonistSkeleton,
  region: SkinRegion,
): SkinBindingStats {
  const position = geometry.getAttribute('position');
  if (!position) throw new Error('Cannot skin geometry without position attribute.');
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  let maxInfluences = 0;
  let minWeightSum = Number.POSITIVE_INFINITY;
  let maxWeightSum = 0;
  let invalidIndices = 0;
  const point = new Vector3();

  for (let vertex = 0; vertex < position.count; vertex += 1) {
    point.fromBufferAttribute(position, vertex);
    const influences = normalizeWeightMap(computeRegionWeights(point, region, skeleton), 4);
    maxInfluences = Math.max(maxInfluences, influences.length);
    let sum = 0;
    for (let slot = 0; slot < 4; slot += 1) {
      const influence = influences[slot];
      if (!influence) continue;
      const index = skeleton.boneIndex.get(influence.bone);
      if (index === undefined) {
        invalidIndices += 1;
        continue;
      }
      indices[vertex * 4 + slot] = index;
      weights[vertex * 4 + slot] = influence.weight;
      sum += influence.weight;
    }
    minWeightSum = Math.min(minWeightSum, sum);
    maxWeightSum = Math.max(maxWeightSum, sum);
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  return { maxInfluences, minWeightSum, maxWeightSum, invalidIndices };
}
