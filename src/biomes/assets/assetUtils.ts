import { Color, Float32BufferAttribute, type BufferGeometry } from 'three';
import { clamp, smoothstep } from '../../utilities/math';
import { valueNoise3D } from '../../utilities/noise';

export function applySolidVertexColor(geometry: BufferGeometry, color: string | Color): BufferGeometry {
  const position = geometry.getAttribute('position');
  if (!position) throw new Error('Cannot color geometry without a position attribute.');
  const sampled = color instanceof Color ? color : new Color(color);
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    colors[index * 3] = sampled.r;
    colors[index * 3 + 1] = sampled.g;
    colors[index * 3 + 2] = sampled.b;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Adds soft organic moss coverage over an existing vertex-color gradient. */
export function applyMossOverlay(
  geometry: BufferGeometry,
  mossColor: string,
  amount: number,
  seed = 0,
): BufferGeometry {
  if (amount <= 0) return geometry;
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color');
  if (!position || !color) return geometry;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) return geometry;
  const moss = new Color(mossColor);
  const current = new Color();
  const span = Math.max(1e-5, bounds.max.y - bounds.min.y);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const heightFactor = smoothstep(0.18, 0.78, (y - bounds.min.y) / span);
    const noise = valueNoise3D(x * 1.6 + seed * 0.31, y * 1.9, z * 1.6 - seed * 0.17, seed);
    const coverage = clamp(heightFactor * amount * (0.42 + noise * 0.8), 0, 0.86);
    current.setRGB(color.getX(index), color.getY(index), color.getZ(index)).lerp(moss, coverage);
    color.setXYZ(index, current.r, current.g, current.b);
  }
  color.needsUpdate = true;
  return geometry;
}
