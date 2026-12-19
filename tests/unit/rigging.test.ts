import { Bone, Mesh, SkinnedMesh, Vector3 } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { protagonistAsset } from '../../src/characters/protagonist/protagonist';
import {
  getBoneNames,
  getFingerChains,
  type ProtagonistSkeleton,
} from '../../src/characters/rigging/skeleton';
import {
  getRig,
  getSkinnedMeshes,
  riggedProtagonistAsset,
} from '../../src/characters/rigging/skinnedProtagonist';
import type { ProceduralAssetInstance } from '../../src/procedural/defineProceduralAsset';

let instance: ProceduralAssetInstance;
let materials: MaterialLibrary;
let resources: DisposalRegistry;
let rig: ProtagonistSkeleton;

beforeAll(() => {
  materials = new MaterialLibrary();
  resources = new DisposalRegistry();
  instance = riggedProtagonistAsset.create(
    {},
    { seed: 'mira-rigging-unit', materials, resources },
  );
  rig = getRig(instance.root);
});

afterAll(() => {
  instance.dispose();
  resources.dispose();
  materials.dispose();
});

describe('M3 skeletal rig', () => {
  it('creates the complete 56-bone hierarchy with anatomically placed joints', () => {
    expect(rig.bones).toHaveLength(56);
    expect(rig.skeleton.bones).toHaveLength(56);
    expect(rig.bones.every((bone) => bone instanceof Bone)).toBe(true);
    expect(new Set(getBoneNames(rig)).size).toBe(56);

    for (const name of ['Root', 'Pelvis', 'Spine', 'Chest', 'Neck', 'Head']) {
      expect(rig.boneMap.has(name), `missing core bone ${name}`).toBe(true);
    }

    const parentOf = (name: string): string | null => {
      const bone = rig.boneMap.get(name);
      expect(bone).toBeDefined();
      return bone?.parent instanceof Bone ? bone.parent.name : null;
    };
    expect(parentOf('Root')).toBeNull();
    expect(parentOf('Pelvis')).toBe('Root');
    expect(parentOf('Spine')).toBe('Pelvis');
    expect(parentOf('Chest')).toBe('Spine');
    expect(parentOf('Neck')).toBe('Chest');
    expect(parentOf('Head')).toBe('Neck');
    expect(parentOf('PonytailTip')).toBe('PonytailMid');

    for (const side of ['L', 'R'] as const) {
      expect(parentOf(`Shoulder_${side}`)).toBe('Chest');
      expect(parentOf(`UpperArm_${side}`)).toBe(`Shoulder_${side}`);
      expect(parentOf(`Forearm_${side}`)).toBe(`UpperArm_${side}`);
      expect(parentOf(`Hand_${side}`)).toBe(`Forearm_${side}`);
      expect(parentOf(`UpperLeg_${side}`)).toBe('Pelvis');
      expect(parentOf(`LowerLeg_${side}`)).toBe(`UpperLeg_${side}`);
      expect(parentOf(`Foot_${side}`)).toBe(`LowerLeg_${side}`);
      expect(parentOf(`Toe_${side}`)).toBe(`Foot_${side}`);
      for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
        expect(parentOf(`${finger}1_${side}`)).toBe(`Hand_${side}`);
        expect(parentOf(`${finger}2_${side}`)).toBe(`${finger}1_${side}`);
      }
    }

    rig.rootBone.updateMatrixWorld(true);
    const world = (name: string): Vector3 => {
      const bone = rig.boneMap.get(name);
      expect(bone).toBeDefined();
      return bone!.getWorldPosition(new Vector3());
    };
    expect(world('Pelvis').y).toBeCloseTo(0.9, 5);
    expect(world('Head').y).toBeCloseTo(1.405, 5);
    expect(world('Hand_L').x).toBeGreaterThan(0.3);
    expect(world('Hand_R').x).toBeLessThan(-0.3);
    expect(world('UpperLeg_L').x).toBeGreaterThan(0);
    expect(world('PonytailTip').x).toBeGreaterThan(0.2);
  });

  it('defines matching finger chains for both hands', () => {
    for (const side of [-1, 1] as const) {
      const chains = getFingerChains(side);
      expect(chains.map((chain) => chain.name)).toEqual([
        'Thumb',
        'Index',
        'Middle',
        'Ring',
        'Pinky',
      ]);
      for (const chain of chains) {
        expect(chain.base.distanceTo(chain.mid)).toBeGreaterThan(0.02);
        expect(chain.mid.distanceTo(chain.tip)).toBeGreaterThan(0.015);
      }
    }
    expect(getFingerChains(1)[0]?.base.x).not.toBe(0);
    expect(getFingerChains(-1)[0]?.base.x).toBeCloseTo(-(getFingerChains(1)[0]?.base.x ?? 0), 6);
  });

  it('binds every approved M2 mesh to one shared skeleton', () => {
    const source = protagonistAsset.create({}, { seed: 'mira-m2-rig-compare' });
    const skinnedMeshes = getSkinnedMeshes(instance.root);
    expect(skinnedMeshes).toHaveLength(instance.metadata.meshCount);
    expect(skinnedMeshes).toHaveLength(source.metadata.meshCount);
    expect(instance.metadata.triangleCount).toBe(source.metadata.triangleCount);
    expect(instance.metadata.vertexCount).toBe(source.metadata.vertexCount);
    expect(instance.metadata.meshCount).toBe(60);
    expect(instance.metadata.triangleCount).toBe(53_306);
    expect(instance.metadata.vertexCount).toBe(153_043);

    let plainMeshes = 0;
    instance.root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (!(object instanceof SkinnedMesh)) plainMeshes += 1;
    });
    expect(plainMeshes).toBe(0);
    for (const mesh of skinnedMeshes) {
      expect(mesh.skeleton).toBe(rig.skeleton);
      expect(mesh.frustumCulled).toBe(false);
    }
    source.dispose();
  });

  it('produces normalized, finite, valid procedural skin weights', () => {
    let maxInfluences = 0;
    let invalidIndices = 0;
    let minSum = Number.POSITIVE_INFINITY;
    let maxSum = 0;
    let checkedVertices = 0;

    for (const mesh of getSkinnedMeshes(instance.root)) {
      const skinIndex = mesh.geometry.getAttribute('skinIndex');
      const skinWeight = mesh.geometry.getAttribute('skinWeight');
      expect(skinIndex).toBeDefined();
      expect(skinWeight).toBeDefined();
      expect(skinIndex.count).toBe(mesh.geometry.getAttribute('position').count);
      expect(skinWeight.count).toBe(skinIndex.count);
      const indices = skinIndex.array as ArrayLike<number>;
      const weights = skinWeight.array as ArrayLike<number>;

      for (let vertex = 0; vertex < skinIndex.count; vertex += 1) {
        let sum = 0;
        let influences = 0;
        for (let slot = 0; slot < 4; slot += 1) {
          const offset = vertex * 4 + slot;
          const index = indices[offset] ?? -1;
          const weight = weights[offset] ?? 0;
          if (weight <= 0) continue;
          influences += 1;
          if (
            !Number.isFinite(index) ||
            index < 0 ||
            index >= rig.bones.length ||
            !Number.isFinite(weight) ||
            weight <= 0
          ) {
            invalidIndices += 1;
          }
          sum += weight;
        }
        maxInfluences = Math.max(maxInfluences, influences);
        minSum = Math.min(minSum, sum);
        maxSum = Math.max(maxSum, sum);
        checkedVertices += 1;
      }
    }

    expect(checkedVertices).toBe(instance.metadata.vertexCount);
    expect(maxInfluences).toBeLessThanOrEqual(4);
    expect(invalidIndices).toBe(0);
    expect(minSum).toBeGreaterThan(0.999);
    expect(maxSum).toBeLessThan(1.001);
  });

  it('registers procedural facial morph targets on the skinned face meshes', () => {
    const names = new Set<string>();
    let morphMeshes = 0;
    for (const mesh of getSkinnedMeshes(instance.root)) {
      const dictionary = mesh.morphTargetDictionary;
      if (!dictionary) continue;
      morphMeshes += 1;
      expect(mesh.morphTargetInfluences?.length).toBeGreaterThan(0);
      for (const name of Object.keys(dictionary)) {
        names.add(name);
        const morphs = mesh.geometry.morphAttributes.position;
        if (!morphs) throw new Error(`Morph mesh ${mesh.name} has no position morph attributes.`);
        const attribute = morphs[dictionary[name] ?? 0];
        expect(attribute).toBeDefined();
        expect(attribute.count).toBe(mesh.geometry.getAttribute('position').count);
      }
    }
    expect(morphMeshes).toBe(8);
    for (const expected of [
      'blink',
      'wide',
      'raise',
      'curious',
      'happyBrow',
      'smile',
      'surprise',
    ]) {
      expect(names, `missing morph target ${expected}`).toContain(expected);
    }
  });
});
