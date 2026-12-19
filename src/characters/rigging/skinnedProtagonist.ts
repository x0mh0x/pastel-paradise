import {
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { defineProceduralAsset, type ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { protagonistAsset } from '../protagonist/protagonist';
import { protagonistDefaults, type ProtagonistConfig } from '../protagonist/config';
import { HEAD_CENTER_Y, HEAD_PROFILE } from '../protagonist/head';
import { radialLoftFrontPoint } from '../geometry/radialLoft';
import { clamp } from '../../utilities/math';
import { assignSkinAttributes, type SkinRegion } from './skinWeights';
import { createProtagonistSkeleton, type HandSide, type ProtagonistSkeleton } from './skeleton';

export type FaceRole = 'eyes' | 'brows' | 'mouth';

interface MeshClassification {
  readonly region: SkinRegion;
  readonly faceRole?: FaceRole;
}

export interface RiggedProtagonistUserData {
  readonly rig: ProtagonistSkeleton;
  readonly skinnedMeshes: readonly SkinnedMesh[];
}

/**
 * Converts the approved M2 procedural protagonist into skinned meshes without
 * changing its geometry, materials, silhouette, or palette.
 */
export const riggedProtagonistAsset = defineProceduralAsset<ProtagonistConfig>({
  kind: 'character.protagonist.mira-sunwake.rigged',
  displayName: 'Mira Sunwake — Rigged',
  revision: 1,
  tags: ['character', 'protagonist', 'm3', 'rigged', 'skinned'],
  defaultConfig: protagonistDefaults,
  build(config, context): Group {
    return buildRiggedProtagonist(config, context);
  },
});

export function buildRiggedProtagonist(config: ProtagonistConfig, context: ProceduralBuildContext): Group {
  const source = protagonistAsset.create(config, {
    seed: 'mira-m2-source-for-m3',
    materials: context.materials,
    resources: context.resources,
  });
  source.root.updateMatrixWorld(true);
  const handMatrices = readHandMatrices(source.root);
  const skeleton = createProtagonistSkeleton(handMatrices);

  const root = new Group();
  root.name = 'MiraSunwakeRig';
  const rigGroup = new Group();
  rigGroup.name = 'Rig';
  rigGroup.add(skeleton.rootBone);
  root.add(rigGroup);
  rigGroup.updateMatrixWorld(true);
  skeleton.skeleton.calculateInverses();

  const skinnedGroup = new Group();
  skinnedGroup.name = 'SkinnedMeshes';
  root.add(skinnedGroup);
  const skinnedMeshes: SkinnedMesh[] = [];

  source.root.traverse((object) => {
    if (!(object instanceof Mesh) || object instanceof SkinnedMesh) return;
    const classification = classifyMesh(object, source.root);
    if (!classification) return;
    const material = object.material as Material;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    assignSkinAttributes(geometry, skeleton, classification.region);
    addFacialMorphTargets(geometry, classification, material.name);
    context.resources.track(geometry);

    const skinned = new SkinnedMesh(geometry, material);
    skinned.name = `${object.name}.Skinned`;
    skinned.castShadow = object.castShadow;
    skinned.receiveShadow = object.receiveShadow;
    skinned.frustumCulled = false;
    skinned.updateMorphTargets();
    skinned.bind(skeleton.skeleton, new Matrix4());
    skinnedGroup.add(skinned);
    skinnedMeshes.push(skinned);
  });

  const userData: RiggedProtagonistUserData = { rig: skeleton, skinnedMeshes };
  root.userData.rig = userData;
  return root;
}

export function getRig(root: Object3D): ProtagonistSkeleton {
  const data = root.userData.rig as RiggedProtagonistUserData | undefined;
  if (!data) throw new Error('Object does not contain a rigged protagonist payload.');
  return data.rig;
}

export function getSkinnedMeshes(root: Object3D): readonly SkinnedMesh[] {
  const data = root.userData.rig as RiggedProtagonistUserData | undefined;
  if (!data) throw new Error('Object does not contain a rigged protagonist payload.');
  return data.skinnedMeshes;
}

function readHandMatrices(root: Object3D): Record<HandSide, Matrix4> {
  const left = root.getObjectByName('Hand.L');
  const right = root.getObjectByName('Hand.R');
  if (!left || !right) throw new Error('M2 protagonist is missing Hand.L or Hand.R.');
  return { L: left.matrixWorld.clone(), R: right.matrixWorld.clone() };
}

function classifyMesh(mesh: Mesh, sourceRoot: Object3D): MeshClassification | null {
  const names: string[] = [];
  let cursor: Object3D | null = mesh;
  while (cursor && cursor !== sourceRoot) {
    names.push(cursor.name);
    cursor = cursor.parent;
  }
  const has = (name: string): boolean => names.includes(name);

  if (has('Body.Neck')) return { region: 'neck' };
  if (has('Head.Eyes')) return { region: 'head', faceRole: 'eyes' };
  if (has('Head.Brows')) return { region: 'head', faceRole: 'brows' };
  if (has('Head.Mouth')) return { region: 'head', faceRole: 'mouth' };
  if (has('Hair.Ponytail')) return { region: 'ponytail' };
  if (has('Hair.Ribbon')) return { region: 'ribbon' };
  if (
    has('Head.Skin') ||
    has('Head.SkinDetails') ||
    has('Head.Freckles') ||
    has('Hair.Cap') ||
    has('Hair.Bangs') ||
    has('Hair.CrownLocks') ||
    has('Head.Center')
  ) {
    return { region: 'head' };
  }
  if (has('Outfit.Pouch')) return { region: 'pouch' };
  if (has('Outfit.Charm')) return { region: 'charm' };
  if (has('Outfit.Scarf')) return { region: 'scarf' };
  if (has('Outfit.Skirt')) return { region: 'skirt' };
  if (has('Outfit.BaseLayers') || has('Outfit.Vest') || has('Outfit.Belt')) return { region: 'torso' };
  if (has('Hand.L')) return { region: 'hand_L' };
  if (has('Hand.R')) return { region: 'hand_R' };
  if (has('Arm.L')) return { region: 'arm_L' };
  if (has('Arm.R')) return { region: 'arm_R' };
  if (has('Boot.L')) return { region: 'boot_L' };
  if (has('Boot.R')) return { region: 'boot_R' };
  if (has('Leg.L')) return { region: 'leg_L' };
  if (has('Leg.R')) return { region: 'leg_R' };
  return null;
}

interface EyeCenter {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function eyeCenters(): readonly EyeCenter[] {
  return [-1, 1].map((side) => {
    const x = side * 0.076;
    const localY = 0.009;
    const front = radialLoftFrontPoint(HEAD_PROFILE, localY, x);
    return { x, y: HEAD_CENTER_Y + localY, z: (front?.z ?? 0.185) - 0.006 };
  });
}

function makeMorphAttribute(name: string, values: Float32Array): Float32BufferAttribute {
  const attribute = new Float32BufferAttribute(values, 3);
  attribute.name = name;
  return attribute;
}

function addFacialMorphTargets(geometry: BufferGeometry, classification: MeshClassification, materialName: string): void {
  if (!classification.faceRole) return;
  const position = geometry.getAttribute('position');
  if (!position) return;
  const count = position.count;
  const morphs: Float32BufferAttribute[] = [];

  if (classification.faceRole === 'eyes' && materialName.startsWith('protagonist.')) {
    const blink = new Float32Array(count * 3);
    const wide = new Float32Array(count * 3);
    const centers = eyeCenters();
    const isLash = materialName === 'protagonist.lash';
    for (let index = 0; index < count; index += 1) {
      const x = position.getX(index);
      const y = position.getY(index);
      const z = position.getZ(index);
      const center = x >= 0 ? centers[1] : centers[0];
      if (!center) continue;
      if (isLash) {
        const nx = clamp((x - center.x) / 0.052, -1, 1);
        const targetX = center.x + (x - center.x) * 0.9;
        const targetY = center.y - 0.003 + 0.0035 * (1 - nx * nx);
        const localY = targetY - HEAD_CENTER_Y;
        const front = radialLoftFrontPoint(HEAD_PROFILE, localY, targetX);
        blink[index * 3] = targetX;
        blink[index * 3 + 1] = targetY;
        blink[index * 3 + 2] = (front?.z ?? center.z) + 0.004;
      } else {
        blink[index * 3] = center.x + (x - center.x) * 0.92;
        blink[index * 3 + 1] = center.y + (y - center.y) * 0.9;
        blink[index * 3 + 2] = z - 0.06;
      }
      wide[index * 3] = center.x + (x - center.x) * 1.065;
      wide[index * 3 + 1] = center.y + (y - center.y) * 1.065;
      wide[index * 3 + 2] = z + 0.0015;
    }
    morphs.push(makeMorphAttribute('blink', blink), makeMorphAttribute('wide', wide));
  }

  if (classification.faceRole === 'brows' && materialName === 'protagonist.brow') {
    const raise = new Float32Array(count * 3);
    const curious = new Float32Array(count * 3);
    const happy = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const x = position.getX(index);
      const y = position.getY(index);
      const z = position.getZ(index);
      raise[index * 3] = x;
      raise[index * 3 + 1] = y + 0.011;
      raise[index * 3 + 2] = z + 0.001;
      curious[index * 3] = x;
      curious[index * 3 + 1] = y + (x > 0 ? 0.016 : -0.0025);
      curious[index * 3 + 2] = z;
      happy[index * 3] = x;
      happy[index * 3 + 1] = y + 0.0045;
      happy[index * 3 + 2] = z;
    }
    morphs.push(
      makeMorphAttribute('raise', raise),
      makeMorphAttribute('curious', curious),
      makeMorphAttribute('happyBrow', happy),
    );
  }

  if (
    classification.faceRole === 'mouth' &&
    (materialName === 'protagonist.lip' || materialName === 'protagonist.lipLight')
  ) {
    const smile = new Float32Array(count * 3);
    const surprise = new Float32Array(count * 3);
    const curious = new Float32Array(count * 3);
    const lowerLip = materialName === 'protagonist.lipLight';
    for (let index = 0; index < count; index += 1) {
      const x = position.getX(index);
      const y = position.getY(index);
      const z = position.getZ(index);
      const nx = clamp(x / 0.043, -1, 1);
      smile[index * 3] = x * 1.12;
      smile[index * 3 + 1] = y + 0.006 * Math.abs(nx) ** 1.4 + (lowerLip ? 0.0012 : 0);
      smile[index * 3 + 2] = z + 0.0015 * (1 - nx * nx);

      if (lowerLip) {
        surprise[index * 3] = x * 0.72;
        surprise[index * 3 + 1] = y - 0.012;
        surprise[index * 3 + 2] = z - 0.001;
      } else {
        surprise[index * 3] = x * 0.78;
        surprise[index * 3 + 1] = y + 0.002;
        surprise[index * 3 + 2] = z + 0.001;
      }

      curious[index * 3] = x * 1.02 + (lowerLip ? 0.002 : 0);
      curious[index * 3 + 1] = y + (x > 0 ? 0.006 * nx : -0.0015);
      curious[index * 3 + 2] = z + 0.001;
    }
    morphs.push(
      makeMorphAttribute('smile', smile),
      makeMorphAttribute('surprise', surprise),
      makeMorphAttribute('curious', curious),
    );
  }

  if (morphs.length > 0) {
    geometry.morphAttributes.position = morphs;
    geometry.morphTargetsRelative = false;
  }
}
