import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  StaticDrawUsage,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type {
  BiomeBuildContext,
  BiomePlacement,
  BiomeTemplateDefinition,
  BiomeTemplateStats,
} from './biomeTypes';

export interface BiomeInstancingResult {
  readonly root: Group;
  readonly vegetationRoot: Group;
  readonly decorationRoot: Group;
  readonly instancedMeshes: readonly InstancedMesh[];
  readonly templateStats: readonly BiomeTemplateStats[];
  readonly uniqueGeometryCount: number;
  readonly uniqueMaterialCount: number;
  readonly drawCalls: number;
  readonly triangleCount: number;
  readonly estimatedMemoryBytes: number;
  dispose(): void;
}

interface GeometryRecord {
  readonly bytes: number;
  readonly triangles: number;
}

/**
 * Converts template asset batches and deterministic placements into one
 * InstancedMesh per template child material. Geometry and materials are shared
 * by the world's registries; only instance buffers are owned here.
 */
export function createBiomeInstancing(
  templates: ReadonlyMap<string, BiomeTemplateDefinition>,
  placements: readonly BiomePlacement[],
  context: BiomeBuildContext,
): BiomeInstancingResult {
  const root = new Group();
  root.name = 'Island.BiomeDressing';
  const vegetationRoot = new Group();
  vegetationRoot.name = 'Biome.Vegetation';
  const decorationRoot = new Group();
  decorationRoot.name = 'Biome.NaturalDecoration';
  root.add(vegetationRoot, decorationRoot);

  const byTemplate = new Map<string, BiomePlacement[]>();
  for (const placement of placements) {
    const list = byTemplate.get(placement.templateId) ?? [];
    list.push(placement);
    byTemplate.set(placement.templateId, list);
  }

  const instancedMeshes: InstancedMesh[] = [];
  const templateStats: BiomeTemplateStats[] = [];
  const geometryRecords = new Map<string, GeometryRecord>();
  const materialIds = new Set<string>();
  let totalTriangles = 0;
  let instanceBufferBytes = 0;

  const up = new Vector3(0, 1, 0);
  const normal = new Vector3();
  const position = new Vector3();
  const scale = new Vector3();
  const alignQuaternion = new Quaternion();
  const yawQuaternion = new Quaternion();
  const finalQuaternion = new Quaternion();
  const tint = new Color();

  for (const [templateId, templatePlacements] of byTemplate) {
    const template = templates.get(templateId);
    if (!template) throw new RangeError(`Unknown biome template "${templateId}".`);
    const assetRoot = template.build(context);
    const children: Mesh[] = [];
    assetRoot.traverse((object) => {
      if (object instanceof Mesh && !(object instanceof InstancedMesh)) children.push(object);
    });
    if (children.length === 0) {
      throw new Error(`Biome template "${templateId}" produced no render meshes.`);
    }
    const targetRoot = template.layer === 'vegetation' ? vegetationRoot : decorationRoot;
    const matrices: Matrix4[] = [];
    for (const placement of templatePlacements) {
      normal.set(placement.normal[0], placement.normal[1], placement.normal[2]).normalize();
      alignQuaternion.setFromUnitVectors(up, normal);
      finalQuaternion.identity().slerp(alignQuaternion, placement.normalAlign);
      yawQuaternion.setFromAxisAngle(up, placement.rotationY);
      finalQuaternion.multiply(yawQuaternion);
      position.set(placement.x, placement.y, placement.z);
      scale.setScalar(placement.scale);
      matrices.push(new Matrix4().compose(position, finalQuaternion, scale));
    }

    let templateTriangles = 0;
    let templateMemory = 0;
    for (const [childIndex, child] of children.entries()) {
      if (Array.isArray(child.material)) {
        throw new Error(`Biome template "${templateId}" child "${child.name}" must use one material.`);
      }
      const material = child.material as Material;
      materialIds.add(material.uuid);
      const geometryRecord = geometryRecords.get(child.geometry.uuid) ?? {
        bytes: geometryByteLength(child.geometry),
        triangles: geometryTriangleCount(child.geometry),
      };
      geometryRecords.set(child.geometry.uuid, geometryRecord);
      const instanced = new InstancedMesh(child.geometry, material, templatePlacements.length);
      instanced.name = `Biome.${template.id}.${child.name || `Batch${childIndex}`}.Instanced`;
      instanced.castShadow = false;
      instanced.receiveShadow = false;
      instanced.frustumCulled = false;
      instanced.instanceMatrix.setUsage(StaticDrawUsage);
      for (let index = 0; index < templatePlacements.length; index += 1) {
        const placement = templatePlacements[index];
        const instanceMatrix = matrices[index];
        if (!placement || !instanceMatrix) continue;
        instanced.setMatrixAt(index, instanceMatrix);
        tint.setRGB(placement.tint, placement.tint, placement.tint);
        instanced.setColorAt(index, tint);
      }
      instanced.instanceMatrix.needsUpdate = true;
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
      targetRoot.add(instanced);
      instancedMeshes.push(instanced);
      templateTriangles += geometryRecord.triangles * templatePlacements.length;
      templateMemory +=
        templatePlacements.length * 16 * Float32Array.BYTES_PER_ELEMENT +
        templatePlacements.length * 3 * Float32Array.BYTES_PER_ELEMENT;
    }
    totalTriangles += templateTriangles;
    instanceBufferBytes += templateMemory;
    templateStats.push(
      Object.freeze({
        id: template.id,
        label: template.label,
        category: template.category,
        layer: template.layer,
        instanceCount: templatePlacements.length,
        childMeshCount: children.length,
        triangleCount: templateTriangles,
        estimatedMemoryBytes: templateMemory,
      }),
    );
  }

  let geometryBytes = 0;
  for (const record of geometryRecords.values()) geometryBytes += record.bytes;
  const estimatedMemoryBytes = instanceBufferBytes + geometryBytes;

  return {
    root,
    vegetationRoot,
    decorationRoot,
    instancedMeshes: Object.freeze(instancedMeshes),
    templateStats: Object.freeze(templateStats),
    uniqueGeometryCount: geometryRecords.size,
    uniqueMaterialCount: materialIds.size,
    drawCalls: instancedMeshes.length,
    triangleCount: totalTriangles,
    estimatedMemoryBytes,
    dispose(): void {
      for (const instanced of instancedMeshes) instanced.dispose();
      vegetationRoot.clear();
      decorationRoot.clear();
      root.clear();
    },
  };
}

function geometryTriangleCount(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  if (index) return Math.floor(index.count / 3);
  const position = geometry.getAttribute('position');
  return position ? Math.floor(position.count / 3) : 0;
}

function geometryByteLength(geometry: BufferGeometry): number {
  let bytes = 0;
  for (const attribute of Object.values(geometry.attributes)) {
    const array = attribute.array as ArrayLike<number> & { byteLength?: number };
    bytes += array.byteLength ?? attribute.count * attribute.itemSize * Float32Array.BYTES_PER_ELEMENT;
  }
  const index = geometry.getIndex();
  if (index) {
    const array = index.array as ArrayLike<number> & { byteLength?: number };
    bytes += array.byteLength ?? index.count * Uint32Array.BYTES_PER_ELEMENT;
  }
  return bytes;
}
