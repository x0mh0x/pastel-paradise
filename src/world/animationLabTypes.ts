import type { ProtagonistView } from '../camera/ProtagonistStudioCamera';
import type { ProtagonistClipName } from '../characters/animation/clips';
import type { AnimationPlaybackState } from '../characters/animation/CharacterAnimationController';
import type { ExpressionName } from '../characters/animation/ExpressionController';
import type { ProtagonistAssetSnapshot } from './protagonistTypes';

export interface SecondaryMotionSnapshot {
  readonly boneCount: number;
  readonly activeClip: string;
  readonly maxAngle: number;
  readonly energy: number;
  readonly stable: boolean;
}

export interface AnimationLabSnapshot extends ProtagonistAssetSnapshot {
  readonly activeAnimation: ProtagonistClipName;
  readonly clipTime: number;
  readonly expression: ExpressionName;
  readonly playbackSpeed: number;
  readonly animationState: AnimationPlaybackState;
  readonly boneCount: number;
  readonly skinnedMeshCount: number;
  readonly secondaryMotion: SecondaryMotionSnapshot;
  readonly animationUpdateMs: number;
  readonly expressionUpdateMs: number;
  readonly secondaryMotionUpdateMs: number;
  readonly activeView: ProtagonistView;
}
