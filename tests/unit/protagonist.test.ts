import {
  Bone,
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  SkinnedMesh,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PROTAGONIST_VIEW_IDS,
  PROTAGONIST_VIEWS,
  ProtagonistStudioCamera,
  type ProtagonistView,
} from '../../src/camera/ProtagonistStudioCamera';
import { HEAD_CENTER_LOCAL_Y, HEAD_PIVOT_Y } from '../../src/characters/protagonist/head';
import { PROTAGONIST_KIND, protagonistAsset } from '../../src/characters/protagonist/protagonist';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import type { ProceduralAssetInstance } from '../../src/procedural/defineProceduralAsset';
import { validateAssetInstance } from '../../src/procedural/validateAsset';
import { DEFAULT_PROTAGONIST_SEED, ProtagonistShowcaseWorld } from '../../src/world/ProtagonistShowcaseWorld';
import { geometryDigest } from './assetTestUtils';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('M2 protagonist asset', () => {
  it('generates a deterministic, valid full-body character with rich metadata', () => {
    const first = protagonistAsset.create({}, { seed: 'mira-unit-seed' });
    const second = protagonistAsset.create({}, { seed: 'mira-unit-seed' });

    expect(first.metadata.kind).toBe(PROTAGONIST_KIND);
    expect(first.metadata.displayName).toBe('Mira Sunwake');
    expect(first.metadata.tags).toEqual(expect.arrayContaining(['character', 'protagonist', 'm2', 'hero']));
    expect(first.metadata.triangleCount).toBeGreaterThan(50_000);
    expect(first.metadata.triangleCount).toBeLessThan(65_000);
    expect(first.metadata.meshCount).toBeGreaterThanOrEqual(55);
    expect(first.metadata.meshCount).toBeLessThanOrEqual(70);
    expect(first.metadata.materialCount).toBeGreaterThanOrEqual(25);
    expect(first.metadata.geometryCount).toBe(first.metadata.meshCount);
    expect(first.metadata.vertexCount).toBeGreaterThan(140_000);
    expect(geometryDigest(first.root)).toBe(geometryDigest(second.root));
    expect(first.metadata.triangleCount).toBe(second.metadata.triangleCount);
    expect(first.metadata.vertexCount).toBe(second.metadata.vertexCount);

    const validation = validateAssetInstance(first);
    expect(validation.valid, validation.issues.map((issue) => `${issue.mesh}: ${issue.issue}`).join('; ')).toBe(true);
    expect(validation.issues).toEqual([]);
    expect(validation.materialCount).toBe(first.metadata.materialCount);

    const size = first.bounds.getSize(new Vector3());
    expect(first.bounds.min.y).toBeGreaterThan(-0.05);
    expect(first.bounds.max.y).toBeGreaterThan(1.78);
    expect(first.bounds.max.y).toBeLessThan(1.93);
    expect(size.x).toBeGreaterThan(0.62);
    expect(size.x).toBeLessThan(0.86);
    expect(size.z).toBeGreaterThan(0.5);
    expect(size.z).toBeLessThan(0.7);

    first.dispose();
    first.dispose();
    second.dispose();
  });

  it('organizes anatomy, hair, outfit, limbs, hands, and boots into a rig-ready hierarchy', () => {
    const instance = protagonistAsset.create({}, { seed: 'mira-hierarchy' });
    const root = instance.root;
    expect(root.name).toBe('MiraSunwake');
    for (const name of [
      'Body',
      'Body.Neck',
      'Head',
      'Head.Center',
      'Hair',
      'Hair.Cap',
      'Hair.Bangs',
      'Hair.CrownLocks',
      'Hair.Ponytail',
      'Hair.Ribbon',
      'Outfit',
      'Outfit.BaseLayers',
      'Outfit.Vest',
      'Outfit.Scarf',
      'Outfit.Belt',
      'Outfit.Skirt',
      'Outfit.Pouch',
      'Outfit.Charm',
      'Limbs',
      'Arm.L',
      'Arm.R',
      'Hand.L',
      'Hand.R',
      'Leg.L',
      'Leg.R',
      'Boot.L',
      'Boot.R',
    ]) {
      expect(root.getObjectByName(name), `missing hierarchy node ${name}`).toBeDefined();
    }

    const head = root.getObjectByName('Head');
    const headCenter = root.getObjectByName('Head.Center');
    expect(head?.position.y).toBeCloseTo(HEAD_PIVOT_Y, 6);
    expect(headCenter?.position.y).toBeCloseTo(HEAD_CENTER_LOCAL_Y, 6);
    expect(root.getObjectByName('Hair')?.parent).toBe(headCenter);
    expect(root.getObjectByName('Hand.L')?.parent?.name).toBe('Arm.L');
    expect(root.getObjectByName('Hand.R')?.parent?.name).toBe('Arm.R');
    expect(root.getObjectByName('Boot.L')?.parent?.name).toBe('Leg.L');
    expect(root.getObjectByName('Boot.R')?.parent?.name).toBe('Leg.R');
    expect(root.getObjectByName('Outfit')?.parent).toBe(root);
    expect(root.getObjectByName('Limbs')?.parent).toBe(root);

    let meshes = 0;
    let bones = 0;
    let skinned = 0;
    root.traverse((object) => {
      if (object instanceof Mesh) meshes += 1;
      if (object instanceof Bone) bones += 1;
      if (object instanceof SkinnedMesh) skinned += 1;
    });
    expect(meshes).toBe(instance.metadata.meshCount);
    expect(bones).toBe(0);
    expect(skinned).toBe(0);
    instance.dispose();
  });

  it('assigns distinct physical materials and preserves vertex-color channels', () => {
    const instance = protagonistAsset.create({}, { seed: 'mira-materials' });
    const names = new Set<string>();
    const materials = new Set<string>();
    const vertexColorMeshes: string[] = [];
    instance.root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const material = object.material;
      expect(material).toBeInstanceOf(MeshPhysicalMaterial);
      if (Array.isArray(material)) throw new Error('Protagonist meshes should use single materials.');
      names.add(material.name);
      materials.add(material.uuid);
      if (object.geometry.getAttribute('color')) vertexColorMeshes.push(material.name);
    });
    expect(materials.size).toBe(instance.metadata.materialCount);
    for (const expected of [
      'protagonist.skinVertex',
      'protagonist.skin',
      'protagonist.eyeWhite',
      'protagonist.iris',
      'protagonist.pupil',
      'protagonist.catchlight',
      'protagonist.lash',
      'protagonist.brow',
      'protagonist.lip',
      'protagonist.hairVertex',
      'protagonist.hair',
      'protagonist.coralFabric',
      'protagonist.creamFabric',
      'protagonist.tealFabric',
      'protagonist.tealPetal',
      'protagonist.creamPetal',
      'protagonist.ribbon',
      'protagonist.leather',
      'protagonist.metal',
      'protagonist.sock',
    ]) {
      expect(names, `missing material ${expected}`).toContain(expected);
    }
    expect(vertexColorMeshes).toEqual(
      expect.arrayContaining([
        'protagonist.skinVertex',
        'protagonist.iris',
        'protagonist.hairVertex',
        'protagonist.tealPetal',
        'protagonist.creamPetal',
      ]),
    );
    instance.dispose();
  });

  it('owns private resources by default and respects shared world ownership', () => {
    const registryDispose = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const materialDispose = vi.spyOn(MaterialLibrary.prototype, 'dispose');
    const privateInstance = protagonistAsset.create({}, { seed: 'mira-private' });
    expect(registryDispose).not.toHaveBeenCalled();
    expect(materialDispose).not.toHaveBeenCalled();
    privateInstance.dispose();
    expect(registryDispose).toHaveBeenCalledTimes(1);
    expect(materialDispose).toHaveBeenCalledTimes(1);

    const sharedMaterials = new MaterialLibrary();
    const sharedResources = new DisposalRegistry();
    const sharedInstance = protagonistAsset.create(
      {},
      { seed: 'mira-shared', materials: sharedMaterials, resources: sharedResources },
    );
    expect(sharedMaterials.size).toBeGreaterThanOrEqual(25);
    expect(sharedResources.size).toBe(sharedInstance.metadata.geometryCount);
    sharedInstance.dispose();
    expect(sharedResources.disposed).toBe(false);
    expect(sharedMaterials.size).toBeGreaterThan(0);
    sharedResources.dispose();
    sharedMaterials.dispose();
    expect(sharedResources.disposed).toBe(true);
    expect(sharedMaterials.size).toBe(0);
  });

  it('reports missing or malformed geometry through asset validation', () => {
    const emptyRoot = new Group();
    const emptyInstance: ProceduralAssetInstance = {
      root: emptyRoot,
      bounds: new Box3(),
      metadata: {
        id: 'fake-empty',
        kind: 'fake',
        displayName: 'Fake',
        seed: 'fake',
        revision: 1,
        vertexCount: 0,
        triangleCount: 0,
        meshCount: 0,
        materialCount: 0,
        geometryCount: 0,
        tags: [],
      },
      dispose: () => undefined,
    };
    const emptyReport = validateAssetInstance(emptyInstance);
    expect(emptyReport.valid).toBe(false);
    expect(emptyReport.issues[0]?.issue).toContain('no meshes');

    const brokenGeometry = new BufferGeometry();
    brokenGeometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, Number.NaN, 0, 0, 0, 1, 0], 3));
    brokenGeometry.setIndex([0, 1, 2]);
    const brokenRoot = new Group();
    const brokenMaterial = new MeshBasicMaterial();
    brokenRoot.add(new Mesh(brokenGeometry, brokenMaterial));
    const brokenInstance: ProceduralAssetInstance = {
      ...emptyInstance,
      root: brokenRoot,
      bounds: new Box3(),
    };
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const brokenReport = validateAssetInstance(brokenInstance);
    consoleError.mockRestore();
    expect(brokenReport.valid).toBe(false);
    expect(brokenReport.issues.some((issue) => issue.issue.includes('missing normal'))).toBe(true);
    expect(brokenReport.issues.some((issue) => issue.issue.includes('non-finite position'))).toBe(true);
    brokenGeometry.dispose();
    brokenMaterial.dispose();
  });
});

describe('M2 protagonist studio camera and showcase world', () => {
  it('exposes all required inspection views with distinct framing and working orbit controls', () => {
    expect(PROTAGONIST_VIEW_IDS).toEqual([
      'showcase',
      'front',
      'three-quarter',
      'side',
      'back',
      'face-detail',
    ]);
    expect(PROTAGONIST_VIEWS.map((view) => view.label)).toEqual([
      'Showcase',
      'Front',
      'Three-quarter',
      'Side',
      'Back',
      'Face detail',
    ]);
    const camera = new ProtagonistStudioCamera();
    camera.camera.aspect = 1.6;
    const positions = new Map<ProtagonistView, string>();
    for (const id of PROTAGONIST_VIEW_IDS) {
      camera.setView(id);
      camera.update(0);
      expect(camera.view).toBe(id);
      positions.set(id, camera.camera.position.toArray().map((value) => value.toFixed(3)).join(','));
    }
    expect(new Set(positions.values()).size).toBe(PROTAGONIST_VIEW_IDS.length);
    camera.setView('front');
    const frontPosition = camera.camera.position.clone();
    const frontFov = camera.camera.fov;
    camera.orbit(80, -30);
    camera.zoom(250);
    camera.update(0);
    expect(camera.camera.position.distanceTo(frontPosition)).toBeGreaterThan(0.05);
    camera.reset();
    camera.update(0);
    expect(camera.camera.position.distanceTo(frontPosition)).toBeLessThan(1e-6);
    expect(camera.camera.fov).toBe(frontFov);
    camera.setView('face-detail');
    expect(camera.camera.fov).toBe(30);
    expect(camera.camera.position.length()).toBeLessThan(frontPosition.length());
    expect(() => camera.setView('unknown' as ProtagonistView)).toThrow(RangeError);
  });

  it('builds the dedicated atelier with validated metrics and releases resources on dispose', () => {
    const registryDispose = vi.spyOn(DisposalRegistry.prototype, 'dispose');
    const materialDispose = vi.spyOn(MaterialLibrary.prototype, 'dispose');
    const world = new ProtagonistShowcaseWorld();
    const snapshot = world.snapshot;
    expect(snapshot.name).toBe('Mira Sunwake');
    expect(snapshot.kind).toBe(PROTAGONIST_KIND);
    expect(snapshot.seed).toBe(DEFAULT_PROTAGONIST_SEED);
    expect(snapshot.status).toBe('ready');
    expect(snapshot.issues).toEqual([]);
    expect(snapshot.triangleCount).toBeGreaterThan(50_000);
    expect(snapshot.meshCount).toBeGreaterThanOrEqual(55);
    expect(snapshot.materialCount).toBeGreaterThanOrEqual(25);
    expect(snapshot.geometryCount).toBe(snapshot.meshCount);
    expect(snapshot.generationMs).toBeGreaterThan(0);
    expect(snapshot.generationMs).toBeLessThan(10_000);
    expect(snapshot.bounds.size[1]).toBeGreaterThan(1.78);
    expect(world.scene.getObjectByName('Atelier.Stage')).toBeDefined();
    expect(world.scene.getObjectByName('Atelier.CharacterSlot')).toBeDefined();
    expect(world.scene.getObjectByName('MiraSunwake')).toBeDefined();
    expect(world.scene.getObjectByName('Atelier.Light.Key')).toBeDefined();
    const registriesBefore = registryDispose.mock.calls.length;
    const materialsBefore = materialDispose.mock.calls.length;
    world.dispose();
    world.dispose();
    expect(registryDispose.mock.calls.length).toBeGreaterThan(registriesBefore);
    expect(materialDispose.mock.calls.length).toBeGreaterThan(materialsBefore);
    expect(world.scene.children).toHaveLength(0);
  });
});
