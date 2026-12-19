import { BufferAttribute, Color, type BufferGeometry, type ColorRepresentation } from 'three';
import { clamp } from '../utilities/math';

export interface ColorStop {
  offset: number;
  color: ColorRepresentation;
}

export type GradientAxis = 'x' | 'y' | 'z';

/**
 * Bakes a multi-stop gradient into a linear-space vertex color attribute.
 * Generators can therefore ship one material per surface family while still
 * art-directing soft base-to-tip color transitions.
 */
export function applyVerticalGradient(
  geometry: BufferGeometry,
  stops: readonly ColorStop[],
  axis: GradientAxis = 'y',
): BufferGeometry {
  if (stops.length < 2) {
    throw new RangeError('A vertex gradient needs at least two color stops.');
  }
  const position = geometry.getAttribute('position');
  if (!position) {
    throw new Error('Vertex gradient requires a position attribute.');
  }
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) {
    throw new Error('Unable to compute geometry bounds for vertex gradient.');
  }

  const sortedStops = [...stops]
    .sort((a, b) => a.offset - b.offset)
    .map((stop) => ({ offset: stop.offset, color: new Color(stop.color) }));
  const min = bounds.min[axis];
  const max = bounds.max[axis];
  const span = max - min;
  const colors = new Float32Array(position.count * 3);
  const sampled = new Color();

  for (let index = 0; index < position.count; index += 1) {
    const coordinate = axis === 'x' ? position.getX(index) : axis === 'y' ? position.getY(index) : position.getZ(index);
    const amount = span > 0 ? clamp((coordinate - min) / span, 0, 1) : 0;
    sampleGradient(sortedStops, amount, sampled);
    colors[index * 3] = sampled.r;
    colors[index * 3 + 1] = sampled.g;
    colors[index * 3 + 2] = sampled.b;
  }

  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

function sampleGradient(
  stops: readonly { offset: number; color: Color }[],
  amount: number,
  target: Color,
): void {
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) return;
  if (amount <= first.offset) {
    target.copy(first.color);
    return;
  }
  if (amount >= last.offset) {
    target.copy(last.color);
    return;
  }

  for (let index = 0; index < stops.length - 1; index += 1) {
    const start = stops[index];
    const end = stops[index + 1];
    if (!start || !end || amount > end.offset) continue;
    const span = end.offset - start.offset;
    const local = span > 0 ? (amount - start.offset) / span : 0;
    target.copy(start.color).lerp(end.color, local);
    return;
  }
}
