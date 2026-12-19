import * as THREE from 'three';

export interface PastelMaterialSpec {
  color: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: THREE.ColorRepresentation;
  sheenRoughness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  vertexColors?: boolean;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  flatShading?: boolean;
  name?: string;
}

/**
 * Central factory for stylized physical materials. Caching by semantic key
 * keeps draw-call material switches low and gives artists one tuning surface.
 */
export function createPastelMaterial(spec: PastelMaterialSpec): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name: spec.name,
    color: spec.color,
    roughness: spec.roughness ?? 0.56,
    metalness: spec.metalness ?? 0,
    clearcoat: spec.clearcoat ?? 0,
    clearcoatRoughness: spec.clearcoatRoughness ?? 0.35,
    sheen: spec.sheen ?? 0,
    sheenColor: spec.sheenColor ?? 0xffffff,
    sheenRoughness: spec.sheenRoughness ?? 0.5,
    emissive: spec.emissive ?? 0x000000,
    emissiveIntensity: spec.emissiveIntensity ?? 0,
    vertexColors: spec.vertexColors ?? false,
    side: spec.side ?? THREE.FrontSide,
    transparent: spec.transparent ?? false,
    opacity: spec.opacity ?? 1,
    flatShading: spec.flatShading ?? false,
  });
}

export class MaterialLibrary implements DisposableMaterialLibrary {
  private readonly materials = new Map<string, THREE.MeshPhysicalMaterial>();

  get(key: string, spec: PastelMaterialSpec): THREE.MeshPhysicalMaterial {
    const existing = this.materials.get(key);
    if (existing) return existing;

    const material = createPastelMaterial({ ...spec, name: spec.name ?? key });
    this.materials.set(key, material);
    return material;
  }

  get size(): number {
    return this.materials.size;
  }

  dispose(): void {
    for (const material of this.materials.values()) {
      material.dispose();
    }
    this.materials.clear();
  }
}

interface DisposableMaterialLibrary {
  dispose(): void;
}
