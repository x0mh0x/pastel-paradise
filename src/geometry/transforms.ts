import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Vec3Tuple } from './BufferGeometryBuilder';

export interface TransformSpec {
  position?: Vec3Tuple;
  /** Euler XYZ angles in radians. */
  rotation?: Vec3Tuple;
  scale?: Vec3Tuple | number;
}

export function createMatrix(spec: TransformSpec = {}): Matrix4 {
  const position = new Vector3(...(spec.position ?? [0, 0, 0]));
  const quaternion = new Quaternion().setFromEuler(new Euler(...(spec.rotation ?? [0, 0, 0]), 'XYZ'));
  const scaleValue = spec.scale ?? 1;
  const scale = typeof scaleValue === 'number' ? new Vector3(scaleValue, scaleValue, scaleValue) : new Vector3(...scaleValue);
  return new Matrix4().compose(position, quaternion, scale);
}

export function multiplyMatrices(parent: Matrix4, ...locals: readonly (Matrix4 | TransformSpec)[]): Matrix4 {
  const result = parent.clone();
  for (const local of locals) {
    result.multiply(local instanceof Matrix4 ? local : createMatrix(local));
  }
  return result;
}
