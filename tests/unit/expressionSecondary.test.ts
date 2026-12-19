import { Vector3 } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { DisposalRegistry } from '../../src/core/DisposalRegistry';
import { CharacterAnimationController } from '../../src/characters/animation/CharacterAnimationController';
import { ExpressionController } from '../../src/characters/animation/ExpressionController';
import {
  SecondaryMotionController,
  SECONDARY_MOTION_BONES,
} from '../../src/characters/animation/SecondaryMotionController';
import { createProtagonistAnimationClips } from '../../src/characters/animation/clips';
import { getRig, riggedProtagonistAsset } from '../../src/characters/rigging/skinnedProtagonist';
import {
  DEFAULT_ANIMATION_LAB_SEED,
  ProtagonistAnimationWorld,
} from '../../src/world/ProtagonistAnimationWorld';
import type { ProceduralAssetInstance } from '../../src/procedural/defineProceduralAsset';
import type { FrameInfo } from '../../src/rendering/RenderLoop';

let instance: ProceduralAssetInstance;
let materials: MaterialLibrary;
let resources: DisposalRegistry;

beforeAll(() => {
  materials = new MaterialLibrary();
  resources = new DisposalRegistry();
  instance = riggedProtagonistAsset.create(
    {},
    { seed: 'mira-expression-unit', materials, resources },
  );
});

afterAll(() => {
  instance.dispose();
  resources.dispose();
  materials.dispose();
});

function frame(deltaSeconds: number, elapsedSeconds: number): FrameInfo {
  return { frame: 1, deltaMs: deltaSeconds * 1000, deltaSeconds, elapsedSeconds };
}

function advance(controller: ExpressionController, seconds: number): void {
  const steps = Math.ceil(seconds / 0.1);
  for (let index = 0; index < steps; index += 1) {
    controller.update(Math.min(0.1, seconds - index * 0.1));
  }
}

describe('facial expression controller', () => {
  it('smoothly switches expressions and remains independent from locomotion', () => {
    const animation = new CharacterAnimationController({
      root: instance.root,
      clips: { ...createProtagonistAnimationClips() },
    });
    const expressions = new ExpressionController(instance.root, { firstAutoBlinkSeconds: 20 });
    expect(expressions.morphMeshCount).toBeGreaterThan(0);

    expressions.setExpression('happy');
    advance(expressions, 0.2);
    expect(expressions.expression).toBe('happy');
    expect(expressions.getMorphWeight('smile')).toBeCloseTo(1, 5);
    expect(expressions.getMorphWeight('happyBrow')).toBeCloseTo(0.85, 5);

    animation.play('run', { fadeDuration: 0.1 });
    animation.update(0.1);
    advance(expressions, 0.1);
    expect(animation.activeClip).toBe('run');
    expect(expressions.expression).toBe('happy');
    expect(expressions.getMorphWeight('smile')).toBeCloseTo(1, 5);

    expressions.setExpression('surprised');
    advance(expressions, 0.2);
    expect(expressions.expression).toBe('surprised');
    expect(expressions.getMorphWeight('raise')).toBeCloseTo(1, 5);
    expect(expressions.getMorphWeight('wide')).toBeCloseTo(0.9, 5);
    expect(expressions.getMorphWeight('surprise')).toBeCloseTo(0.9, 5);
    expect(expressions.getMorphWeight('smile')).toBeCloseTo(0, 5);

    expressions.setExpression('curious');
    advance(expressions, 0.2);
    expect(expressions.getMorphWeight('curious')).toBeCloseTo(1, 5);

    expressions.reset();
    expect(expressions.getMorphWeight('curious')).toBe(0);
    expect(expressions.getStatus().expression).toBe('neutral');
    animation.dispose();
    expressions.dispose();
  });

  it('supports manual and automatic natural blinks without replacing the expression', () => {
    const expressions = new ExpressionController(instance.root, { firstAutoBlinkSeconds: 20 });
    expressions.setExpression('happy');
    advance(expressions, 0.2);
    expect(expressions.getMorphWeight('smile')).toBeCloseTo(1, 5);

    expressions.triggerBlink();
    expressions.update(0.06);
    expect(expressions.getMorphWeight('blink')).toBeGreaterThan(0.5);
    expect(expressions.getMorphWeight('smile')).toBeCloseTo(1, 5);
    advance(expressions, 0.3);
    expect(expressions.getMorphWeight('blink')).toBeCloseTo(0, 5);
    expect(expressions.expression).toBe('happy');

    const autoBlinkExpressions = new ExpressionController(instance.root, {
      firstAutoBlinkSeconds: 0.01,
    });
    autoBlinkExpressions.update(0.06);
    expect(autoBlinkExpressions.getMorphWeight('blink')).toBeGreaterThan(0);
    autoBlinkExpressions.dispose();

    expressions.setExpression('blinking');
    advance(expressions, 0.2);
    expect(expressions.getMorphWeight('blink')).toBeCloseTo(1, 5);
    expressions.dispose();
    expect(expressions.isDisposed).toBe(true);
  });
});

describe('secondary motion controller', () => {
  it('drives all secondary bones with stable, damped, delta-time-aware springs', () => {
    const rig = getRig(instance.root);
    const secondary = new SecondaryMotionController(rig);
    expect(secondary.boneCount).toBe(SECONDARY_MOTION_BONES.length);
    expect(secondary.boneCount).toBe(14);

    secondary.update(1 / 60, { clipName: 'run' });
    const ponytail = secondary.getBoneAngle('PonytailTip');
    expect(ponytail).not.toBeNull();
    expect(Math.abs(ponytail!.pitch) + Math.abs(ponytail!.yaw) + Math.abs(ponytail!.roll)).toBeGreaterThan(0);

    for (let index = 0; index < 100; index += 1) {
      secondary.update(0.1, { clipName: 'run' });
    }
    const status = secondary.getStatus();
    expect(status.stable).toBe(true);
    expect(status.maxAngle).toBeLessThanOrEqual(0.36);
    expect(Number.isFinite(status.energy)).toBe(true);
    expect(status.lastDeltaSeconds).toBeCloseTo(0.1, 5);

    const dampedStart = secondary.getStatus().energy;
    for (let index = 0; index < 30; index += 1) {
      secondary.update(1 / 60, { clipName: 'idle', intensity: 0 });
    }
    const dampedEnd = secondary.getStatus().energy;
    expect(dampedEnd).toBeLessThan(dampedStart);

    secondary.reset();
    const resetAngle = secondary.getBoneAngle('SkirtFront');
    expect(resetAngle).toEqual({ pitch: 0, yaw: 0, roll: 0 });
    const bone = rig.boneMap.get('SkirtFront');
    expect(bone?.rotation.x).toBe(0);
    expect(bone?.rotation.y).toBe(0);
    expect(bone?.rotation.z).toBe(0);
    secondary.dispose();
  });
});

describe('M3 animation laboratory world', () => {
  it('builds, controls, updates, and disposes the rigged showcase', () => {
    const world = new ProtagonistAnimationWorld('mira-world-unit');
    const initial = world.getSnapshot();
    expect(initial.name).toBe('Mira Sunwake — Rigged');
    expect(initial.kind).toBe('character.protagonist.mira-sunwake.rigged');
    expect(initial.seed).toBe('mira-world-unit');
    expect(initial.status).toBe('ready');
    expect(initial.issues).toEqual([]);
    expect(initial.activeAnimation).toBe('idle');
    expect(initial.animationState).toBe('playing');
    expect(initial.boneCount).toBe(56);
    expect(initial.skinnedMeshCount).toBe(60);
    expect(initial.triangleCount).toBe(53_306);
    expect(initial.secondaryMotion.boneCount).toBe(14);
    expect(world.scene.getObjectByName('AnimationLab.Stage')).toBeDefined();
    expect(world.scene.getObjectByName('MiraSunwakeRig')).toBeDefined();

    const running = world.playAnimation('run');
    expect(running.activeAnimation).toBe('run');
    world.update(frame(1 / 60, 1 / 60));
    const afterUpdate = world.getSnapshot();
    expect(afterUpdate.activeAnimation).toBe('run');
    expect(afterUpdate.animationUpdateMs).toBeGreaterThan(0);
    expect(afterUpdate.secondaryMotionUpdateMs).toBeGreaterThan(0);
    expect(afterUpdate.secondaryMotion.stable).toBe(true);

    const happy = world.setExpression('happy');
    expect(happy.expression).toBe('happy');
    const paused = world.pause();
    expect(paused.animationState).toBe('paused');
    world.update(frame(1 / 60, 1 / 30));
    expect(world.getSnapshot().animationState).toBe('paused');
    expect(world.resume().animationState).toBe('playing');
    expect(world.setSpeed(1.5).playbackSpeed).toBe(1.5);
    const reset = world.reset();
    expect(reset.activeAnimation).toBe('idle');
    expect(reset.expression).toBe('neutral');
    expect(reset.playbackSpeed).toBe(1);

    world.setView('face-detail');
    expect(world.getSnapshot().activeView).toBe('face-detail');
    world.dispose();
    world.dispose();
    expect(world.scene.children).toHaveLength(0);
  });

  it('keeps the M3 default seed stable for browser validation', () => {
    const world = new ProtagonistAnimationWorld();
    expect(world.getSnapshot().seed).toBe(DEFAULT_ANIMATION_LAB_SEED);
    const position = world.scene.position;
    expect(position.equals(new Vector3())).toBe(true);
    world.dispose();
  });
});
