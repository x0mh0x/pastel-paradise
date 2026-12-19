import { Mesh, type Material } from 'three';
import { validateGeometry } from '../geometry/validation';
import type { ProceduralAssetInstance } from './defineProceduralAsset';

export interface AssetValidationIssue {
  readonly mesh: string;
  readonly issue: string;
}

export interface AssetValidationSummary {
  readonly valid: boolean;
  readonly meshCount: number;
  readonly geometryCount: number;
  readonly materialCount: number;
  readonly issues: readonly AssetValidationIssue[];
}

/** Traverses a generated asset and validates every mesh geometry. */
export function validateAssetInstance(instance: ProceduralAssetInstance): AssetValidationSummary {
  const issues: AssetValidationIssue[] = [];
  const geometries = new Set<string>();
  const materials = new Set<string>();
  let meshCount = 0;

  instance.root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    meshCount += 1;
    geometries.add(object.geometry.uuid);
    if (Array.isArray(object.material)) {
      for (const material of object.material as Material[]) materials.add(material.uuid);
    } else {
      materials.add(object.material.uuid);
    }
    const report = validateGeometry(object.geometry);
    for (const issue of report.issues) {
      issues.push({ mesh: object.name || `mesh-${meshCount}`, issue });
    }
  });

  if (meshCount === 0) issues.push({ mesh: instance.root.name, issue: 'asset contains no meshes' });
  if (!instance.bounds.isEmpty() && !Number.isFinite(instance.bounds.min.y + instance.bounds.max.y)) {
    issues.push({ mesh: instance.root.name, issue: 'asset bounds are not finite' });
  }

  return Object.freeze({
    valid: issues.length === 0,
    meshCount,
    geometryCount: geometries.size,
    materialCount: materials.size,
    issues: Object.freeze(issues),
  });
}
