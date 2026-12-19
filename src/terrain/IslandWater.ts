import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { DisposalRegistry } from '../core/DisposalRegistry';
import { smoothstep } from '../utilities/math';
import type { TerrainHeightfield } from './TerrainHeightfield';
import type { TerrainConfig } from './types';

export const WATER_INNER_SEGMENTS = 112;
const WATER_HALF_EXTENT = 500;

const WATER_VERTEX_SHADER = /* glsl */ `
  attribute float aShore;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying float vShore;
  varying float vDistance;
  varying float vWave;
  varying vec3 vWaveNormal;

  float waterWave(vec2 p, float t) {
    return sin(p.x * 0.16 + t * 0.65) * 0.026
      + sin(p.y * 0.21 - t * 0.50) * 0.021
      + sin((p.x + p.y) * 0.09 + t * 0.35) * 0.016;
  }

  void main() {
    vec3 transformed = position;
    float wave = waterWave(position.xz, uTime);
    transformed.y += wave * mix(1.0, 0.42, aShore);
    float dx = cos(position.x * 0.16 + uTime * 0.65) * 0.16 * 0.026
      + cos((position.x + position.z) * 0.09 + uTime * 0.35) * 0.09 * 0.016;
    float dz = cos(position.z * 0.21 - uTime * 0.50) * 0.21 * 0.021
      + cos((position.x + position.z) * 0.09 + uTime * 0.35) * 0.09 * 0.016;
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vUv = uv;
    vWorldPosition = world.xyz;
    vShore = aShore;
    vDistance = length(position.xz);
    vWave = wave;
    vWaveNormal = normalize(vec3(-dx, 1.0, -dz));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSkyColor;
  uniform vec3 uSunDirection;
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying float vShore;
  varying float vDistance;
  varying float vWave;
  varying vec3 vWaveNormal;

  void main() {
    vec2 p = vWorldPosition.xz;
    vec3 normal = normalize(vWaveNormal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);

    float shoreBlend = smoothstep(0.0, 0.62, vShore);
    vec3 color = mix(uDeepColor, uMidColor, shoreBlend);
    color = mix(color, uShallowColor, smoothstep(0.42, 1.0, vShore));

    float fresnelBase = 1.0 - max(dot(normal, viewDirection), 0.0);
    float fresnel = fresnelBase * fresnelBase * fresnelBase;
    color = mix(color, uSkyColor, fresnel * 0.38);

    vec3 halfDirection = normalize(uSunDirection + viewDirection);
    float specBase = max(dot(normal, halfDirection), 0.0);
    float spec2 = specBase * specBase;
    float spec4 = spec2 * spec2;
    float spec8 = spec4 * spec4;
    float specular = spec8 * spec8 * spec8 * spec8 * spec8 * spec8 * spec8;
    color += vec3(1.0, 0.94, 0.83) * (specular * 0.62 + spec4 * 0.045);

    float shimmer = clamp(0.5 + vWave * 14.0, 0.0, 1.0);
    color += vec3(0.018, 0.032, 0.036) * shimmer * (1.0 - vShore * 0.7);

    float foamBand = smoothstep(0.54, 0.76, vShore);
    float foamBreak = clamp(0.78 + vWave * 2.2 + vWaveNormal.z * 1.5, 0.0, 1.0);
    float foam = foamBand * smoothstep(0.48, 0.95, foamBreak);
    color = mix(color, uFoamColor, foam * 0.72);

    float alpha = mix(1.0, 0.53, smoothstep(0.08, 0.94, vShore));
    alpha = max(alpha, foam * 0.76);
    alpha *= 1.0 - smoothstep(190.0, 430.0, vDistance);

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface IslandWaterOptions {
  readonly innerSegments?: number;
}
/**
 * Lightweight two-layer stylized ocean: a tessellated near-shore water surface
 * carrying per-vertex depth/shore data and a large deep-ocean horizon skirt.
 */
export class IslandWater {
  readonly root = new Group();
  readonly material: ShaderMaterial;
  readonly innerMesh: Mesh;
  private readonly innerGeometry: BufferGeometry;

  constructor(
    config: TerrainConfig,
    heightfield: TerrainHeightfield,
    resources: DisposalRegistry,
    options: IslandWaterOptions = {},
  ) {
    this.root.name = 'IslandWater';
    const segments = options.innerSegments ?? WATER_INNER_SEGMENTS;
    this.innerGeometry = createWaterGridGeometry(WATER_HALF_EXTENT, segments, (x, z) => {
      const ground = heightfield.sampleHeight(x, z);
      const depth = Math.max(0, config.seaLevel - ground);
      return 1 - smoothstep(0.1, 3.5, depth);
    });
    resources.track(this.innerGeometry);

    this.material = new ShaderMaterial({
      name: 'terrain.water.stylized',
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: 0,
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new Color('#2f86b8') },
        uMidColor: { value: new Color('#49b5d0') },
        uShallowColor: { value: new Color('#92ead9') },
        uFoamColor: { value: new Color('#fffaf1') },
        uSkyColor: { value: new Color('#d5ebff') },
        uSunDirection: { value: new Vector3(-0.38, 0.78, 0.42).normalize() },
      },
    });
    resources.track(this.material);

    this.innerMesh = new Mesh(this.innerGeometry, this.material);
    this.innerMesh.name = 'IslandWater.Surface';
    this.innerMesh.position.y = config.seaLevel;
    this.innerMesh.renderOrder = 2;
    this.innerMesh.frustumCulled = false;
    this.root.add(this.innerMesh);
  }

  setTime(elapsedSeconds: number): void {
    this.material.uniforms.uTime!.value = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  }

  get triangleCount(): number {
    const indices = this.innerGeometry.getIndex()?.count ?? 0;
    return Math.floor(indices / 3);
  }

  get vertexCount(): number {
    return this.innerGeometry.getAttribute('position')?.count ?? 0;
  }
}

function createWaterGridGeometry(
  halfExtent: number,
  segments: number,
  shoreAt: (x: number, z: number) => number,
): BufferGeometry {
  const side = segments + 1;
  const vertexCount = side * side;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const shore = new Float32Array(vertexCount);
  const indices = new Uint32Array(segments * segments * 6);

  for (let iz = 0; iz < side; iz += 1) {
    const vz = (iz / segments) * 2 - 1;
    // Cubic concentration keeps near-shore water at ~1.6 m resolution while
    // allowing one continuous surface to dissolve into the far horizon.
    const z = halfExtent * (0.2 * vz + 0.8 * vz * vz * vz);
    for (let ix = 0; ix < side; ix += 1) {
      const vx = (ix / segments) * 2 - 1;
      const x = halfExtent * (0.2 * vx + 0.8 * vx * vx * vx);
      const vertex = iz * side + ix;
      const p = vertex * 3;
      positions[p] = x;
      positions[p + 1] = 0;
      positions[p + 2] = z;
      const uv = vertex * 2;
      uvs[uv] = ix / segments;
      uvs[uv + 1] = iz / segments;
      shore[vertex] = shoreAt(x, z);
    }
  }

  let index = 0;
  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * side + ix;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      indices[index] = a;
      indices[index + 1] = c;
      indices[index + 2] = b;
      indices[index + 3] = b;
      indices[index + 4] = c;
      indices[index + 5] = d;
      index += 6;
    }
  }

  const geometry = new BufferGeometry();
  geometry.name = 'IslandWater.NearShoreGeometry';
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aShore', new Float32BufferAttribute(shore, 1));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
