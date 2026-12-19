import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DisposalRegistry } from '../core/DisposalRegistry';

export interface ComposePartOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

interface Batch {
  readonly material: Material;
  readonly castShadow: boolean;
  readonly receiveShadow: boolean;
  readonly geometries: BufferGeometry[];
}

/**
 * Composes many transformed parts into one merged mesh per material/shadow
 * configuration. This preserves detailed procedural construction while
 * keeping draw calls low and final geometry under explicit disposal ownership.
 */
export class MeshComposer {
  private readonly batches = new Map<string, Batch>();

  constructor(private readonly resources?: DisposalRegistry) {}

  get batchCount(): number {
    return this.batches.size;
  }

  add(
    source: BufferGeometry,
    material: Material,
    matrix?: Matrix4,
    options: ComposePartOptions = {},
  ): this {
    const castShadow = options.castShadow ?? true;
    const receiveShadow = options.receiveShadow ?? true;
    const key = `${material.uuid}:${castShadow ? 1 : 0}:${receiveShadow ? 1 : 0}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { material, castShadow, receiveShadow, geometries: [] };
      this.batches.set(key, batch);
    }

    const clone = source.clone();
    if (matrix) clone.applyMatrix4(matrix);
    batch.geometries.push(normalizeForMaterial(clone, material));
    return this;
  }

  build(name = 'ComposedAsset'): Group {
    const group = new Group();
    group.name = name;

    for (const batch of this.batches.values()) {
      if (batch.geometries.length === 0) continue;
      const merged =
        batch.geometries.length === 1 ? batch.geometries[0] : mergeGeometries(batch.geometries, false);

      if (merged) {
        if (batch.geometries.length > 1) {
          for (const geometry of batch.geometries) geometry.dispose();
        }
        const mesh = new Mesh(merged, batch.material);
        mesh.name = batch.material.name ? `${batch.material.name}.Batch` : 'MaterialBatch';
        mesh.castShadow = batch.castShadow;
        mesh.receiveShadow = batch.receiveShadow;
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        this.resources?.track(merged);
        group.add(mesh);
      } else {
        // Defensive fallback: keep rendering even if a custom attribute layout
        // prevents merging. Ownership remains tracked for every piece.
        batch.geometries.forEach((geometry, index) => {
          const mesh = new Mesh(geometry, batch.material);
          mesh.name = `${batch.material.name ?? 'Material'}.Fallback.${index}`;
          mesh.castShadow = batch.castShadow;
          mesh.receiveShadow = batch.receiveShadow;
          this.resources?.track(geometry);
          group.add(mesh);
        });
      }
    }

    this.batches.clear();
    return group;
  }
}

function normalizeForMaterial(input: BufferGeometry, material: Material): BufferGeometry {
  let geometry = input;
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();

  const position = geometry.getAttribute('position');
  if (!position) {
    throw new Error('Cannot compose geometry without a position attribute.');
  }

  if (material.vertexColors) {
    if (!geometry.getAttribute('color')) {
      const colors = new Float32Array(position.count * 3);
      colors.fill(1);
      geometry.setAttribute('color', new BufferAttribute(colors, 3));
    }
  } else if (geometry.hasAttribute('color')) {
    geometry.deleteAttribute('color');
  }

  if (!geometry.getAttribute('uv')) {
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(position.count * 2), 2));
  }

  const allowed = new Set(['position', 'normal', 'uv', 'color']);
  for (const attribute of Object.keys(geometry.attributes)) {
    if (!allowed.has(attribute)) geometry.deleteAttribute(attribute);
  }

  if (geometry.getIndex()) {
    const nonIndexed = geometry.toNonIndexed();
    geometry.dispose();
    geometry = nonIndexed;
  }
  geometry.clearGroups();
  return geometry;
}
