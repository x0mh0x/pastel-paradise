import { useEffect, useRef, useState } from 'react';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from '../core/Game';

export function FoundationExperience() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Readonly<GameStatus>>(INITIAL_GAME_STATUS);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;

    const game = new Game({ container });
    const unsubscribe = game.subscribe(setStatus);
    game.start();
    return () => {
      unsubscribe();
      game.dispose();
    };
  }, []);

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
  const geometryLabel =
    status.exhibitTriangles > 0 ? `${status.exhibitTriangles.toLocaleString('en-US')} tris` : '—';

  return (
    <main className="experience" data-phase={status.phase}>
      <header className="brand">
        <span className="brand__mark" aria-hidden="true">
          <span className="brand__spark">✦</span>
        </span>
        <div>
          <p className="brand__eyebrow">M0 · Renderer prelude</p>
          <h1 className="brand__title">
            Pastel <em>Paradise</em>
          </h1>
          <p className="brand__tagline">A cozy island adventure, blooming from code.</p>
        </div>
      </header>

      <div className="milestone-chip">
        <span className="milestone-chip__dot" aria-hidden="true" />
        Milestone 0 · Foundation
      </div>

      <section className="stage" aria-label="Pastel Paradise renderer preview">
        <div ref={viewportRef} className="viewport" data-testid="game-viewport" />
        <div className="vignette" aria-hidden="true" />
      </section>

      <aside className="exhibit-note" aria-label="Procedural exhibit">
        <span className="exhibit-note__kicker">Procedural exhibit</span>
        <span className="exhibit-note__title">{status.exhibitName}</span>
        <span className="exhibit-note__meta">
          {status.exhibitMeshes > 0 ? `${status.exhibitMeshes} meshes · ` : ''}Generated in code
        </span>
      </aside>

      <footer
        className="telemetry-dock"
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
          <span className="telemetry-label">Quality</span>
          <span className="telemetry-value">
            {qualityLabel} · {formatPixelRatio(status.pixelRatio)}
          </span>
        </div>
        <span className="telemetry-divider telemetry-divider--geometry" aria-hidden="true" />
        <div className="telemetry-item telemetry-item--geometry">
          <span className="telemetry-label">Geometry</span>
          <span className="telemetry-value">{geometryLabel}</span>
        </div>
      </footer>

      {isStarting ? (
        <div className="loading-pill" role="status">
          Preparing the atelier…
        </div>
      ) : null}

      {status.phase === 'error' ? (
        <div className="error-panel" role="alert">
          <strong>Renderer unavailable</strong>
          <span>{status.error ?? 'An unknown WebGL startup error occurred.'}</span>
        </div>
      ) : null}
    </main>
  );
}

function formatPixelRatio(value: number): string {
  return `${Number(value.toFixed(2))}×`;
}
