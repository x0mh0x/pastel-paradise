import * as THREE from 'three';
import { MATERIAL_PRESETS, type MaterialPresetName } from './presets';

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
  depthWrite?: boolean;
  ior?: number;
  reflectivity?: number;
  name?: string;
}

export interface StandardMaterialSpec {
  color: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  vertexColors?: boolean;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  flatShading?: boolean;
  depthWrite?: boolean;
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
    depthWrite: spec.depthWrite ?? true,
    ior: spec.ior ?? 1.5,
    reflectivity: spec.reflectivity ?? 0.5,
  });
}

export class MaterialLibrary {
  private readonly materials = new Map<string, THREE.MeshPhysicalMaterial>();
  private readonly standardMaterials = new Map<string, THREE.MeshStandardMaterial>();

  get(key: string, spec: PastelMaterialSpec): THREE.MeshPhysicalMaterial {
    const existing = this.materials.get(key);
    if (existing) return existing;

    const material = createPastelMaterial({ ...spec, name: spec.name ?? key });
    this.materials.set(key, material);
    return material;
  }

  /** Creates or reuses a material from a named appearance preset. */
  getPreset(
    key: string,
    preset: MaterialPresetName,
    overrides: Partial<PastelMaterialSpec> = {},
  ): THREE.MeshPhysicalMaterial {
    return this.get(key, {
      ...MATERIAL_PRESETS[preset],
      ...overrides,
      name: overrides.name ?? `${preset}:${key}`,
    });
  }

  /** Creates or reuses a lightweight standard PBR material for large surfaces. */
  getStandard(key: string, spec: StandardMaterialSpec): THREE.MeshStandardMaterial {
    const existing = this.standardMaterials.get(key);
    if (existing) return existing;
    const material = new THREE.MeshStandardMaterial({
      name: spec.name ?? key,
      color: spec.color,
      roughness: spec.roughness ?? 0.8,
      metalness: spec.metalness ?? 0,
      emissive: spec.emissive ?? 0x000000,
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      vertexColors: spec.vertexColors ?? false,
      side: spec.side ?? THREE.FrontSide,
      transparent: spec.transparent ?? false,
      opacity: spec.opacity ?? 1,
      flatShading: spec.flatShading ?? false,
      depthWrite: spec.depthWrite ?? true,
    });
    this.standardMaterials.set(key, material);
    return material;
  }

  has(key: string): boolean {
    return this.materials.has(key) || this.standardMaterials.has(key);
  }

  keys(): readonly string[] {
    return [...this.materials.keys(), ...this.standardMaterials.keys()].sort();
  }

  get size(): number {
    return this.materials.size + this.standardMaterials.size;
  }

  dispose(): void {
    for (const material of this.materials.values()) {
      material.dispose();
    }
    this.materials.clear();
    for (const material of this.standardMaterials.values()) {
      material.dispose();
    }
    this.standardMaterials.clear();
  }
}
