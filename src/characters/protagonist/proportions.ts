import { Vector3 } from 'three';

export const PROTAGONIST_PROPORTIONS = Object.freeze({
  totalHeight: 1.86,
  waistY: 1.0,
  hipY: 0.875,
  shoulderY: 1.285,
  neckBaseY: 1.31,
  shoulderX: 0.172,
  hipX: 0.092,
  elbow: Object.freeze({ x: 0.238, y: 1.07, z: 0.018 }),
  wrist: Object.freeze({ x: 0.308, y: 0.854, z: 0.09 }),
  knee: Object.freeze({ x: 0.106, y: 0.482, z: 0.012 }),
  ankle: Object.freeze({ x: 0.112, y: 0.125, z: 0.0 }),
});

export function mirroredPoint(point: { x: number; y: number; z: number }, side: -1 | 1): Vector3 {
  return new Vector3(point.x * side, point.y, point.z);
}
