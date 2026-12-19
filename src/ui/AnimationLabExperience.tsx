import { useEffect, useRef, useState } from 'react';
import { PROTAGONIST_VIEWS, type ProtagonistView } from '../camera/ProtagonistStudioCamera';
import {
  Game,
  INITIAL_GAME_STATUS,
  type GameStatus,
} from '../core/Game';
import {
  PROTAGONIST_CLIP_NAMES,
  type ProtagonistClipName,
} from '../characters/animation/clips';
import { EXPRESSION_NAMES, type ExpressionName } from '../characters/animation/ExpressionController';
import '../protagonist.css';
import '../animation-lab.css';

const ANIMATION_LABELS: Readonly<Record<ProtagonistClipName, string>> = Object.freeze({
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  jump: 'Jump',
  wave: 'Wave',
  celebration: 'Celebration',
});

const EXPRESSION_LABELS: Readonly<Record<ExpressionName, string>> = Object.freeze({
  neutral: 'Neutral',
  happy: 'Happy',
  surprised: 'Surprised',
  curious: 'Curious',
  blinking: 'Blink',
});

const LAB_VIEWS: readonly { id: ProtagonistView; label: string }[] = Object.freeze([
  { id: 'showcase', label: 'Full body' },
  { id: 'face-detail', label: 'Face close-up' },
]);

export function AnimationLabExperience() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [status, setStatus] = useState<Readonly<GameStatus>>(INITIAL_GAME_STATUS);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;
    const game = new Game({ container, experience: 'animation' });
    gameRef.current = game;
    const unsubscribe = game.subscribe(setStatus);
    game.start();
    return () => {
      unsubscribe();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const animation = status.animation;
  const activeView = animation?.activeView ?? 'showcase';
  const activeViewLabel =
    PROTAGONIST_VIEWS.find((view) => view.id === activeView)?.label ?? 'Showcase';
  const activeAnimation = animation?.activeAnimation ?? 'idle';
  const activeExpression = animation?.expression ?? 'neutral';
  const isRunning = status.phase === 'running';
  const isStarting = status.phase === 'starting' || status.phase === 'idle';
  const qualityLabel = `${status.quality.charAt(0).toUpperCase()}${status.quality.slice(1)}`;
  const rendererLabel = isRunning
    ? status.renderer
    : isStarting
      ? 'Starting…'
      : status.phase === 'error'
        ? 'Offline'
        : 'Stopped';
  const fpsLabel = isRunning ? `${status.fps > 0 ? status.fps : '—'} fps` : isStarting ? 'Warming up' : '—';
  const liveTriangles = status.triangles > 0 ? `${status.triangles.toLocaleString('en-US')} tris` : '—';
  const secondaryLabel = animation
    ? `${animation.secondaryMotion.stable ? 'Stable' : 'Check'} · ${animation.secondaryMotion.boneCount} springs`
    : '—';

  const selectView = (view: ProtagonistView): void => {
    try {
      gameRef.current?.setAnimationView(view);
    } catch {
      // The renderer error panel communicates startup failures.
    }
  };

  const playClip = (clip: ProtagonistClipName): void => {
    try {
      gameRef.current?.playAnimation(clip);
    } catch {
      // Startup failures are displayed by the error panel.
    }
  };

  const selectExpression = (expression: ExpressionName): void => {
    try {
      if (expression === 'blinking') gameRef.current?.triggerBlink();
      else gameRef.current?.setExpression(expression);
    } catch {
      // Startup failures are displayed by the error panel.
    }
  };

  const setSpeed = (speed: number): void => {
    try {
      gameRef.current?.setAnimationSpeed(speed);
    } catch {
      // Invalid slider values are clamped by the input itself.
    }
  };

  return (
    <main
      className="protagonist-experience animation-experience"
      data-phase={status.phase}
      data-active-view={activeView}
      data-active-animation={activeAnimation}
      data-active-expression={activeExpression}
      data-clip-time={animation ? animation.clipTime.toFixed(2) : '0.00'}
      data-testid="animation-experience"
    >
      <section className="protagonist-stage" aria-label="Mira Sunwake animation laboratory">
        <div ref={viewportRef} className="protagonist-viewport" data-testid="game-viewport" />
        <div className="protagonist-vignette" aria-hidden="true" />
      </section>

      <header className="protagonist-brand animation-brand">
        <span className="protagonist-brand__mark" aria-hidden="true">
          <span>✦</span>
        </span>
        <div>
          <p className="protagonist-eyebrow">M3 · Character rigging & animation</p>
          <h1 className="protagonist-title">
            Mira <em>Animation Lab</em>
          </h1>
          <p className="protagonist-tagline">Skeletal rig · Expressions · Secondary motion</p>
        </div>
      </header>

      <aside className="protagonist-panel" aria-label="Animation laboratory controls" data-testid="animation-panel">
        <section className="protagonist-card animation-intro">
          <span className="protagonist-kicker">Rigged protagonist</span>
          <h2>Mira Sunwake</h2>
          <p className="protagonist-role">Island Wayfinder · Fully procedural rig</p>
          <p className="protagonist-bio">
            The approved M2 geometry is preserved and bound to a reusable skeleton, with independently controlled
            expressions and damped hair, skirt, and accessory motion.
          </p>
        </section>

        <section className="protagonist-card animation-views">
          <div className="protagonist-card__heading">
            <span className="protagonist-kicker">Inspection views</span>
            <span className="protagonist-view-chip" data-testid="active-view-label">
              {activeViewLabel}
            </span>
          </div>
          <div className="view-grid" role="group" aria-label="Animation inspection views">
            {LAB_VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                className={`view-button${activeView === view.id ? ' is-active' : ''}`}
                data-testid={`view-${view.id}`}
                aria-pressed={activeView === view.id}
                onClick={() => selectView(view.id)}
              >
                <span>{view.label}</span>
              </button>
            ))}
          </div>
          <p className="protagonist-hint">Drag to orbit · scroll to zoom · double-click to reset</p>
        </section>

        <section className="protagonist-card animation-clips">
          <div className="protagonist-card__heading">
            <span className="protagonist-kicker">Animations</span>
            <span className="animation-chip" data-testid="active-animation-label">
              {ANIMATION_LABELS[activeAnimation]}
            </span>
          </div>
          <div className="animation-grid" role="group" aria-label="Animation clips">
            {PROTAGONIST_CLIP_NAMES.map((clip) => (
              <button
                key={clip}
                type="button"
                className={`animation-button${activeAnimation === clip ? ' is-active' : ''}`}
                data-testid={`animation-${clip}`}
                aria-pressed={activeAnimation === clip}
                onClick={() => playClip(clip)}
              >
                {ANIMATION_LABELS[clip]}
              </button>
            ))}
          </div>
        </section>

        <section className="protagonist-card animation-expressions">
          <div className="protagonist-card__heading">
            <span className="protagonist-kicker">Expressions</span>
            <span className="animation-chip" data-testid="active-expression-label">
              {EXPRESSION_LABELS[activeExpression]}
            </span>
          </div>
          <div className="expression-grid" role="group" aria-label="Facial expressions">
            {EXPRESSION_NAMES.map((expression) => (
              <button
                key={expression}
                type="button"
                className={`expression-button${activeExpression === expression ? ' is-active' : ''}`}
                data-testid={`expression-${expression}`}
                aria-pressed={activeExpression === expression}
                onClick={() => selectExpression(expression)}
              >
                {EXPRESSION_LABELS[expression]}
              </button>
            ))}
          </div>
        </section>

        <section className="protagonist-card animation-playback">
          <span className="protagonist-kicker">Playback</span>
          <div className="playback-grid">
            <button type="button" data-testid="playback-play" onClick={() => playClip(activeAnimation)}>
              Play
            </button>
            <button type="button" data-testid="playback-pause" onClick={() => gameRef.current?.pauseAnimation()}>
              Pause
            </button>
            <button type="button" data-testid="playback-resume" onClick={() => gameRef.current?.resumeAnimation()}>
              Resume
            </button>
            <button type="button" data-testid="playback-reset" onClick={() => gameRef.current?.resetAnimation()}>
              Reset
            </button>
          </div>
          <label className="speed-control">
            <span>Speed · {animation ? animation.playbackSpeed.toFixed(2) : '1.00'}×</span>
            <input
              type="range"
              min="0.25"
              max="2"
              step="0.05"
              defaultValue="1"
              data-testid="playback-speed"
              onChange={(event) => setSpeed(Number(event.currentTarget.value))}
            />
          </label>
        </section>

        {animation ? (
          <section className="protagonist-card animation-inspector" data-testid="animation-inspector">
            <div className="protagonist-card__heading">
              <span className="protagonist-kicker">Technical inspector</span>
              <span className={`protagonist-status protagonist-status--${animation.status}`} data-testid="animation-status">
                {animation.status}
              </span>
            </div>
            <div className="inspector-grid">
              <div>
                <span>Animation</span>
                <strong data-testid="inspector-animation">{ANIMATION_LABELS[animation.activeAnimation]}</strong>
              </div>
              <div>
                <span>Expression</span>
                <strong data-testid="inspector-expression">{EXPRESSION_LABELS[animation.expression]}</strong>
              </div>
              <div>
                <span>Speed</span>
                <strong data-testid="inspector-speed">{animation.playbackSpeed.toFixed(2)}×</strong>
              </div>
              <div>
                <span>Bones</span>
                <strong data-testid="inspector-bones">{animation.boneCount}</strong>
              </div>
              <div>
                <span>Skinned meshes</span>
                <strong data-testid="inspector-skinned">{animation.skinnedMeshCount}</strong>
              </div>
              <div>
                <span>Triangles</span>
                <strong data-testid="inspector-triangles">
                  {animation.triangleCount.toLocaleString('en-US')}
                </strong>
              </div>
              <div>
                <span>Animation state</span>
                <strong data-testid="inspector-state">{animation.animationState}</strong>
              </div>
              <div>
                <span>Secondary motion</span>
                <strong data-testid="inspector-secondary">{secondaryLabel}</strong>
              </div>
            </div>
            <div className="inspector-wide">
              <span>Update cost</span>
              <code>
                animation {animation.animationUpdateMs.toFixed(2)} ms · expression{' '}
                {animation.expressionUpdateMs.toFixed(2)} ms · springs{' '}
                {animation.secondaryMotionUpdateMs.toFixed(2)} ms
              </code>
            </div>
            <div className="inspector-wide">
              <span>Generator</span>
              <code data-testid="animation-generator">{animation.kind}</code>
            </div>
            {animation.issues.length > 0 ? (
              <ul className="protagonist-issues">
                {animation.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <section className="protagonist-card protagonist-scope">
          <span className="protagonist-kicker">Milestone scope</span>
          <p>
            <strong>M3 rigging and animation only.</strong> Gameplay controls, island terrain, and M4 systems remain
            intentionally out of scope.
          </p>
        </section>
      </aside>

      <footer
        className="protagonist-telemetry"
        aria-live="polite"
        data-testid="renderer-status"
        data-phase={status.phase}
        data-quality={status.quality}
      >
        <div className="telemetry-item">
          <span className="telemetry-label">Renderer</span>
          <span className="telemetry-value">
            <span className={`status-dot status-dot--${status.phase}`} aria-hidden="true" />
            {rendererLabel}
          </span>
        </div>
        <span className="telemetry-divider" aria-hidden="true" />
        <div className="telemetry-item">
          <span className="telemetry-label">Live loop</span>
          <span className="telemetry-value">{fpsLabel}</span>
        </div>
        <span className="telemetry-divider" aria-hidden="true" />
        <div className="telemetry-item">
          <span className="telemetry-label">Scene load</span>
          <span className="telemetry-value">{liveTriangles}</span>
        </div>
        <span className="telemetry-divider telemetry-divider--optional" aria-hidden="true" />
        <div className="telemetry-item telemetry-item--optional">
          <span className="telemetry-label">Draw calls</span>
          <span className="telemetry-value">{status.drawCalls > 0 ? status.drawCalls : '—'}</span>
        </div>
        <span className="telemetry-divider telemetry-divider--optional" aria-hidden="true" />
        <div className="telemetry-item telemetry-item--optional">
          <span className="telemetry-label">Quality</span>
          <span className="telemetry-value">
            {qualityLabel} · {Number(status.pixelRatio.toFixed(2))}×
          </span>
        </div>
      </footer>

      {isStarting ? (
        <div className="protagonist-loading" role="status">
          Preparing the animation laboratory…
        </div>
      ) : null}

      {status.phase === 'error' ? (
        <div className="protagonist-error" role="alert">
          <strong>Animation laboratory unavailable</strong>
          <span>{status.error ?? 'An unknown WebGL startup error occurred.'}</span>
        </div>
      ) : null}
    </main>
  );
}
