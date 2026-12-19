import { AnimationClip } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import {
  createProtagonistAnimationClips,
  PROTAGONIST_CLIP_NAMES,
} from '../../src/characters/animation/clips';
import { CharacterAnimationController } from '../../src/characters/animation/CharacterAnimationController';
import { SECONDARY_MOTION_BONES } from '../../src/characters/animation/SecondaryMotionController';
import { riggedProtagonistAsset } from '../../src/characters/rigging/skinnedProtagonist';
import type { ProceduralAssetInstance } from '../../src/procedural/defineProceduralAsset';

let instance: ProceduralAssetInstance;
let materials: MaterialLibrary;
let resources: DisposalRegistry;

function advance(controller: CharacterAnimationController, seconds: number): void {
  const steps = Math.ceil(seconds / 0.1);
  for (let index = 0; index < steps; index += 1) {
    controller.update(Math.min(0.1, seconds - index * 0.1));
  }
}

beforeAll(() => {
  materials = new MaterialLibrary();
  resources = new DisposalRegistry();
  instance = riggedProtagonistAsset.create(
    {},
    { seed: 'mira-animation-unit', materials, resources },
  );
});

afterAll(() => {
  instance.dispose();
  resources.dispose();
  materials.dispose();
});

describe('procedural animation clips', () => {
  it('generates every required clip with expected duration and tracks', () => {
    const clips = createProtagonistAnimationClips();
    expect(PROTAGONIST_CLIP_NAMES).toEqual(['idle', 'walk', 'run', 'jump', 'wave', 'celebration']);
    expect(Object.keys(clips)).toEqual([...PROTAGONIST_CLIP_NAMES]);

    const expectedDurations: Record<string, number> = {
      idle: 4,
      walk: 1,
      run: 0.62,
      jump: 1.35,
      wave: 1.2,
      celebration: 2,
    };
    for (const name of PROTAGONIST_CLIP_NAMES) {
      const clip = clips[name];
      expect(clip.name).toBe(name);
      expect(clip.duration).toBeCloseTo(expectedDurations[name] ?? -1, 5);
      expect(clip.tracks.length).toBeGreaterThan(15);
      expect(clip.tracks.every((track) => track.name.includes('.'))).toBe(true);
    }

    const trackNames = new Set([...PROTAGONIST_CLIP_NAMES].flatMap((name) => clips[name].tracks.map((track) => track.name)));
    for (const secondaryBone of SECONDARY_MOTION_BONES) {
      expect([...trackNames].some((track) => track.startsWith(`${secondaryBone}.`))).toBe(false);
    }
    expect([...trackNames].some((track) => track.startsWith('UpperLeg_L.quaternion'))).toBe(true);
    expect([...trackNames].some((track) => track.startsWith('UpperArm_R.quaternion'))).toBe(true);
    expect([...trackNames].some((track) => track.startsWith('Root.position'))).toBe(true);
  });
});

describe('character animation controller', () => {
  it('registers clips, crossfades, changes speed, pauses, resumes, and resets', () => {
    const controller = new CharacterAnimationController({
      root: instance.root,
      clips: { ...createProtagonistAnimationClips() },
    });
    expect(controller.activeClip).toBe('idle');
    const idle = controller.activeAction;
    expect(idle?.isRunning()).toBe(true);

    controller.play('walk', { fadeDuration: 0.2 });
    const walk = controller.activeAction;
    expect(walk?.getClip().name).toBe('walk');
    controller.update(0.1);
    expect(walk?.isRunning()).toBe(true);
    expect(walk?.getEffectiveWeight()).toBeGreaterThan(0);
    expect(idle?.getEffectiveWeight()).toBeGreaterThan(0);
    expect(controller.getStatus().registeredClips).toEqual([...PROTAGONIST_CLIP_NAMES]);

    controller.setSpeed(1.75);
    expect(controller.speed).toBe(1.75);
    expect(controller.mixerRoot.timeScale).toBe(1.75);

    const timeBeforePause = walk?.time ?? 0;
    controller.pause();
    expect(controller.isPaused).toBe(true);
    controller.update(0.1);
    expect(walk?.time).toBeCloseTo(timeBeforePause, 6);
    controller.resume();
    controller.update(0.1);
    expect((walk?.time ?? 0)).toBeGreaterThan(timeBeforePause);

    controller.reset();
    expect(controller.activeClip).toBe('idle');
    expect(controller.speed).toBe(1);
    expect(controller.isPaused).toBe(false);
    expect(controller.activeAction?.time).toBeCloseTo(0, 6);
    controller.dispose();
  });

  it('supports interruption and automatically returns to idle after one-shot clips', () => {
    const controller = new CharacterAnimationController({
      root: instance.root,
      clips: { ...createProtagonistAnimationClips() },
    });
    controller.play('jump', { fadeDuration: 0.05 });
    const jump = controller.activeAction;
    controller.update(0.1);
    expect(controller.activeClip).toBe('jump');

    controller.interrupt('run', { fadeDuration: 0.05 });
    const run = controller.activeAction;
    controller.update(0.12);
    expect(controller.activeClip).toBe('run');
    expect(jump?.isRunning()).toBe(false);
    expect(run?.isRunning()).toBe(true);

    controller.play('celebration', { fadeDuration: 0.02 });
    controller.update(0.1);
    expect(controller.activeClip).toBe('celebration');
    advance(controller, 2.1);
    expect(controller.activeClip).toBe('idle');
    expect(controller.activeAction?.getClip().name).toBe('idle');

    expect(() => controller.register('walk', new AnimationClip('duplicate'))).toThrow(
      /already registered/,
    );
    controller.dispose();
    controller.dispose();
    expect(controller.isDisposed).toBe(true);
    expect(() => controller.play('idle')).toThrow(/disposed/);
  });
});
