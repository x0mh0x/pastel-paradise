import { Color, DoubleSide, Group, Mesh, type BufferGeometry } from 'three';
import {
  applyVerticalGradient,
  createLatheGeometry,
  createParametricSurfaceGeometry,
} from '../../geometry';
import { smoothstep } from '../../utilities/math';
import { defineProceduralAsset, type ProceduralBuildContext } from '../defineProceduralAsset';

export const FOUNDATION_BLOOM_ROTOR_NAME = 'FoundationBloom.Rotor';

export interface FoundationBloomConfig {
  outerPetals: number;
  innerPetals: number;
  leafCount: number;
  outerLength: number;
  innerLength: number;
  leafLength: number;
  outerWidth: number;
  innerWidth: number;
  leafWidth: number;
  bloomHeight: number;
}

export const foundationBloomDefaults: Readonly<FoundationBloomConfig> = Object.freeze({
  outerPetals: 10,
  innerPetals: 8,
  leafCount: 4,
  outerLength: 2.38,
  innerLength: 1.38,
  leafLength: 2.46,
  outerWidth: 0.59,
  innerWidth: 0.42,
  leafWidth: 0.33,
  bloomHeight: 0.68,
});

interface PetalGeometrySpec {
  length: number;
  halfWidth: number;
  arch: number;
  tipLift: number;
  baseColor: string;
  tipColor: string;
  rimColor: string;
  uSegments: number;
  vSegments: number;
}

/**
 * M0 diagnostic exhibit — not a production character or world asset.
 *
 * "Foundation Bloom" is an original, purely procedural calibration object that
 * exercises custom parametric surfaces, lathe geometry, vertex colors,
 * physical materials, shadows, deterministic variation, and disposal.
 */
export const foundationBloomAsset = defineProceduralAsset<FoundationBloomConfig>({
  kind: 'exhibit.foundation-bloom',
  displayName: 'Foundation Bloom',
  revision: 1,
  tags: ['diagnostic', 'm0', 'renderer-prelude', 'procedural'],
  defaultConfig: foundationBloomDefaults,
  build(config, context): Group {
    validateConfig(config);

    const root = new Group();
    root.name = 'FoundationBloom';

    const rotor = new Group();
    rotor.name = FOUNDATION_BLOOM_ROTOR_NAME;
    rotor.position.y = config.bloomHeight;
    root.add(rotor);

    const outerMaterial = context.materials.get('petal.outer', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.38,
      clearcoat: 0.26,
      clearcoatRoughness: 0.42,
      sheen: 0.55,
      sheenColor: '#ffd3e7',
      sheenRoughness: 0.42,
      side: DoubleSide,
    });
    const innerMaterial = context.materials.get('petal.inner', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.36,
      clearcoat: 0.3,
      clearcoatRoughness: 0.38,
      sheen: 0.5,
      sheenColor: '#e6d4ff',
      sheenRoughness: 0.4,
      side: DoubleSide,
    });
    const leafMaterial = context.materials.get('leaf.mint', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.52,
      clearcoat: 0.16,
      clearcoatRoughness: 0.45,
      sheen: 0.25,
      sheenColor: '#c9ffec',
      side: DoubleSide,
    });
    const pearlMaterial = context.materials.get('pearl.butter', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.18,
      sheen: 0.3,
      sheenColor: '#ffe8a8',
      emissive: '#ff9a3c',
      emissiveIntensity: 0.035,
      metalness: 0.04,
    });
    const pedestalMaterial = context.materials.get('pedestal.dream', {
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.46,
      clearcoat: 0.32,
      clearcoatRoughness: 0.4,
      sheen: 0.2,
      sheenColor: '#f1e6ff',
      sheenRoughness: 0.5,
    });

    const leafGeometry = context.resources.track(
      createPetalGeometry({
        length: config.leafLength,
        halfWidth: config.leafWidth,
        arch: 0.2,
        tipLift: 0.12,
        baseColor: '#259b7e',
        tipColor: '#8fe8c7',
        rimColor: '#d4ffef',
        uSegments: 18,
        vSegments: 8,
      }),
    );
    const outerGeometry = context.resources.track(
      createPetalGeometry({
        length: config.outerLength,
        halfWidth: config.outerWidth,
        arch: 0.56,
        tipLift: 0.34,
        baseColor: '#ffe4ef',
        tipColor: '#ff79b3',
        rimColor: '#ffc7dc',
        uSegments: 22,
        vSegments: 12,
      }),
    );
    const innerGeometry = context.resources.track(
      createPetalGeometry({
        length: config.innerLength,
        halfWidth: config.innerWidth,
        arch: 0.58,
        tipLift: 0.32,
        baseColor: '#fff0d9',
        tipColor: '#b88aff',
        rimColor: '#ffd0ec',
        uSegments: 18,
        vSegments: 10,
      }),
    );

    addRadialRing(rotor, 'Leaf', leafGeometry, leafMaterial, config.leafCount, Math.PI / 4, context, {
      lengthJitter: 0.055,
      widthJitter: 0.05,
      rotationJitter: 0.025,
      y: -0.035,
    });
    addRadialRing(rotor, 'Petal.Outer', outerGeometry, outerMaterial, config.outerPetals, 0, context, {
      lengthJitter: 0.06,
      widthJitter: 0.045,
      rotationJitter: 0.018,
      y: 0,
    });
    addRadialRing(
      rotor,
      'Petal.Inner',
      innerGeometry,
      innerMaterial,
      config.innerPetals,
      Math.PI / config.innerPetals,
      context,
      { lengthJitter: 0.045, widthJitter: 0.035, rotationJitter: 0.02, y: 0.045 },
    );

    const pearlProfile = [
      [0.5, 0.05],
      [0.58, 0.14],
      [0.55, 0.3],
      [0.46, 0.46],
      [0.33, 0.6],
      [0.17, 0.7],
      [0, 0.76],
    ] as const;
    const pearlGeometry = context.resources.track(
      applyVerticalGradient(createLatheGeometry(pearlProfile, { segments: 48 }), [
        { offset: 0, color: '#ff9e45' },
        { offset: 0.48, color: '#ffd166' },
        { offset: 1, color: '#fff0a8' },
      ]),
    );
    const pearl = new Mesh(pearlGeometry, pearlMaterial);
    pearl.name = 'Pearl.Core';
    pearl.castShadow = true;
    pearl.receiveShadow = true;
    rotor.add(pearl);

    const pedestalProfile = [
      [0, -1.48],
      [0.82, -1.48],
      [1.22, -1.4],
      [1.43, -1.2],
      [1.42, -0.98],
      [1.24, -0.82],
      [0.95, -0.72],
      [0.68, -0.64],
      [0.58, -0.54],
      [0.64, -0.44],
      [0.86, -0.36],
      [0.98, -0.28],
      [0.94, -0.2],
      [0.76, -0.16],
      [0, -0.16],
    ] as const;
    const pedestalGeometry = context.resources.track(
      applyVerticalGradient(createLatheGeometry(pedestalProfile, { segments: 72 }), [
        { offset: 0, color: '#8db5ff' },
        { offset: 0.42, color: '#b6a8ff' },
        { offset: 0.78, color: '#f3cfe8' },
        { offset: 1, color: '#ffe8d2' },
      ]),
    );
    const pedestal = new Mesh(pedestalGeometry, pedestalMaterial);
    pedestal.name = 'Pedestal';
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    root.add(pedestal);

    return root;
  },
});

function createPetalGeometry(spec: PetalGeometrySpec): BufferGeometry {
  const base = new Color(spec.baseColor);
  const tip = new Color(spec.tipColor);
  const rim = new Color(spec.rimColor);

  return createParametricSurfaceGeometry({
    uSegments: spec.uSegments,
    vSegments: spec.vSegments,
    vMin: -1,
    vMax: 1,
    position(u, v, target) {
      const sine = Math.max(0, Math.sin(Math.PI * u));
      const envelope = 0.08 + 0.92 * sine ** 0.72;
      const cup = 1 - 0.62 * v * v;
      const x = v * spec.halfWidth * envelope;
      const y = spec.arch * sine * cup + spec.tipLift * u * u;
      const z = u * spec.length;
      target.set(x, y, z);
    },
    color(u, v, target) {
      target.copy(base).lerp(tip, smoothstep(0.02, 0.94, u));
      const rimAmount = smoothstep(0.35, 1, Math.abs(v)) * Math.sin(Math.PI * u) * 0.2;
      target.lerp(rim, rimAmount);
    },
  });
}

interface RingOptions {
  lengthJitter: number;
  widthJitter: number;
  rotationJitter: number;
  y: number;
}

function addRadialRing(
  parent: Group,
  name: string,
  geometry: BufferGeometry,
  material: Mesh['material'],
  count: number,
  offset: number,
  context: ProceduralBuildContext,
  options: RingOptions,
): void {
  for (let index = 0; index < count; index += 1) {
    const petal = new Mesh(geometry, material);
    petal.name = `${name}.${index.toString().padStart(2, '0')}`;
    petal.rotation.y =
      offset + (index / count) * Math.PI * 2 + context.random.range(-options.rotationJitter, options.rotationJitter);
    petal.scale.set(
      1 + context.random.range(-options.widthJitter, options.widthJitter),
      1 + context.random.range(-0.02, 0.02),
      1 + context.random.range(-options.lengthJitter, options.lengthJitter),
    );
    petal.position.y = options.y + context.random.range(-0.008, 0.008);
    petal.castShadow = true;
    petal.receiveShadow = true;
    parent.add(petal);
  }
}

function validateConfig(config: Readonly<FoundationBloomConfig>): void {
  const positiveValues = [
    config.outerLength,
    config.innerLength,
    config.leafLength,
    config.outerWidth,
    config.innerWidth,
    config.leafWidth,
  ];
  if (positiveValues.some((value) => !(value > 0))) {
    throw new RangeError('Foundation Bloom dimensions must be positive.');
  }
  if (config.outerPetals < 1 || config.innerPetals < 1 || config.leafCount < 1) {
    throw new RangeError('Foundation Bloom requires at least one petal and one leaf.');
  }
}
