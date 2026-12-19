import { Shape } from 'three';

/**
 * Builds a rounded superellipse outline. Exponents above 2 create the soft
 * squircle silhouettes used for badges, cushions, signs, and pastel props.
 */
export function createRoundedShape(
  width: number,
  height: number,
  exponent = 2.6,
  segments = 48,
): Shape {
  if (!(width > 0) || !(height > 0) || !(exponent > 0) || segments < 8) {
    throw new RangeError('Rounded shapes require positive dimensions and at least 8 segments.');
  }

  const shape = new Shape();
  const power = 2 / exponent;
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = Math.sign(cos) * Math.abs(cos) ** power * halfWidth;
    const y = Math.sign(sin) * Math.abs(sin) ** power * halfHeight;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}
