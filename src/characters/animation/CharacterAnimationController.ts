import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  type Object3D,
} from 'three';

export type AnimationPlaybackState = 'playing' | 'paused' | 'idle';

export interface CharacterAnimationStatus {
  readonly activeClip: string | null;
  readonly state: AnimationPlaybackState;
  readonly speed: number;
  readonly registeredClips: readonly string[];
  readonly oneShotClips: readonly string[];
}

export interface CharacterAnimationControllerOptions {
  readonly root: Object3D;
  readonly clips?: Readonly<Record<string, AnimationClip>>;
  readonly oneShotClips?: readonly string[];
  readonly defaultClip?: string;
  readonly defaultFadeDuration?: number;
}

export interface PlayAnimationOptions {
  readonly fadeDuration?: number;
}

/**
 * Central clip owner and playback state machine. A world owns exactly one
 * controller per character; the controller never creates a frame loop.
 */
export class CharacterAnimationController {
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly clips = new Map<string, AnimationClip>();
  private readonly oneShotClips = new Set<string>();
  private activeClipName: string | null = null;
  private playbackSpeed = 1;
  private paused = false;
  private disposed = false;

  private readonly defaultClip: string;
  private readonly defaultFadeDuration: number;

  constructor(private readonly options: CharacterAnimationControllerOptions) {
    this.mixer = new AnimationMixer(options.root);
    this.defaultClip = options.defaultClip ?? 'idle';
    this.defaultFadeDuration = options.defaultFadeDuration ?? 0.22;

    for (const name of options.oneShotClips ?? ['jump', 'celebration']) {
      this.oneShotClips.add(name);
    }
    for (const [name, clip] of Object.entries(options.clips ?? {})) {
      this.register(name, clip);
    }

    this.mixer.addEventListener('finished', this.handleFinished);
    if (this.clips.has(this.defaultClip)) {
      this.play(this.defaultClip, { fadeDuration: 0 });
    }
  }

  get root(): Object3D {
    return this.options.root;
  }

  get mixerRoot(): AnimationMixer {
    return this.mixer;
  }

  get activeClip(): string | null {
    return this.activeClipName;
  }

  get activeAction(): AnimationAction | null {
    return this.activeClipName ? this.actions.get(this.activeClipName) ?? null : null;
  }

  get activeTime(): number {
    return this.activeAction?.time ?? 0;
  }

  get speed(): number {
    return this.playbackSpeed;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  register(name: string, clip: AnimationClip): void {
    this.assertNotDisposed();
    if (this.actions.has(name)) {
      throw new Error(`Animation clip "${name}" is already registered.`);
    }
    if (!(clip instanceof AnimationClip)) {
      throw new TypeError(`Animation clip "${name}" is not an AnimationClip.`);
    }

    const action = this.mixer.clipAction(clip);
    this.actions.set(name, action);
    this.clips.set(name, clip);
  }

  /** Plays a clip and safely interrupts whatever is currently active. */
  play(name: string, options: PlayAnimationOptions = {}): AnimationAction {
    this.assertNotDisposed();
    const next = this.actions.get(name);
    if (!next) throw new RangeError(`Animation clip "${name}" is not registered.`);
    const fadeDuration = Math.max(0, options.fadeDuration ?? this.defaultFadeDuration);
    const previous = this.activeAction;

    if (this.paused) {
      this.paused = false;
      this.mixer.timeScale = this.playbackSpeed;
    }

    if (previous && previous !== next) {
      if (fadeDuration > 0) previous.fadeOut(fadeDuration);
      else previous.stop();
    }

    const oneShot = this.oneShotClips.has(name);
    next.enabled = true;
    next.setLoop(oneShot ? LoopOnce : LoopRepeat, oneShot ? 1 : Infinity);
    next.clampWhenFinished = oneShot;
    next.paused = false;
    next.reset();
    if (previous === next) next.setEffectiveWeight(1);
    else if (fadeDuration > 0) next.fadeIn(fadeDuration);
    else next.setEffectiveWeight(1);
    next.play();

    this.activeClipName = name;
    if (!this.paused) this.mixer.timeScale = this.playbackSpeed;
    return next;
  }

  /** Convenience alias for interrupting the current clip. */
  interrupt(name: string, options: PlayAnimationOptions = {}): AnimationAction {
    return this.play(name, options);
  }

  pause(): void {
    this.assertNotDisposed();
    if (this.paused) return;
    this.paused = true;
    this.mixer.timeScale = 0;
    const action = this.activeAction;
    if (action) action.paused = true;
  }

  resume(): void {
    this.assertNotDisposed();
    if (!this.paused) return;
    this.paused = false;
    const action = this.activeAction;
    if (action) action.paused = false;
    this.mixer.timeScale = this.playbackSpeed;
  }

  setSpeed(speed: number): void {
    this.assertNotDisposed();
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError('Animation speed must be a finite number greater than zero.');
    }
    this.playbackSpeed = speed;
    if (!this.paused) this.mixer.timeScale = speed;
  }

  /** Returns the character to a clean idle pose and playback configuration. */
  reset(): void {
    this.assertNotDisposed();
    this.paused = false;
    this.playbackSpeed = 1;
    this.mixer.timeScale = 1;
    this.mixer.stopAllAction();
    this.activeClipName = null;
    if (this.clips.has(this.defaultClip)) {
      this.play(this.defaultClip, { fadeDuration: 0 });
    }
  }

  returnToIdle(fadeDuration = 0.18): void {
    this.play(this.defaultClip, { fadeDuration });
  }

  update(deltaSeconds: number): void {
    if (this.disposed || this.paused) return;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    this.mixer.update(Math.min(deltaSeconds, 0.1));
  }

  getStatus(): CharacterAnimationStatus {
    return {
      activeClip: this.activeClipName,
      state: this.paused ? 'paused' : this.activeClipName ? 'playing' : 'idle',
      speed: this.playbackSpeed,
      registeredClips: [...this.clips.keys()],
      oneShotClips: [...this.oneShotClips],
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.removeEventListener('finished', this.handleFinished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.options.root);
    this.actions.clear();
    this.clips.clear();
    this.oneShotClips.clear();
    this.activeClipName = null;
  }

  private readonly handleFinished = (event: { action: AnimationAction }): void => {
    if (this.disposed || event.action !== this.activeAction) return;
    const finishedName = this.activeClipName;
    if (!finishedName || !this.oneShotClips.has(finishedName)) return;
    this.activeClipName = null;
    if (this.clips.has(this.defaultClip)) {
      this.play(this.defaultClip, { fadeDuration: 0.18 });
    }
  };

  private assertNotDisposed(): void {
    if (this.disposed) throw new Error('Cannot use a disposed animation controller.');
  }
}
