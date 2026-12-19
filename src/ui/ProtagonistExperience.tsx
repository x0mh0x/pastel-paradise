import { useEffect, useRef, useState } from 'react';
import { PROTAGONIST_VIEWS, type ProtagonistView } from '../camera/ProtagonistStudioCamera';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from '../core/Game';
import '../protagonist.css';

const VIEW_ICONS: Readonly<Record<ProtagonistView, string>> = Object.freeze({
  showcase: '✦',
  front: '◉',
  'three-quarter': '◈',
  side: '▸',
  back: '◂',
  'face-detail': '◎',
});

export function ProtagonistExperience() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [status, setStatus] = useState<Readonly<GameStatus>>(INITIAL_GAME_STATUS);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;
    const game = new Game({ container, experience: 'protagonist' });
    gameRef.current = game;
    const unsubscribe = game.subscribe(setStatus);
    game.start();
    return () => {
      unsubscribe();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const protagonist = status.protagonist;
  const activeView = protagonist?.activeView ?? 'showcase';
  const activeLabel = PROTAGONIST_VIEWS.find((view) => view.id === activeView)?.label ?? 'Showcase';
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

  const selectView = (view: ProtagonistView): void => {
    try {
      gameRef.current?.setProtagonistView(view);
    } catch {
      // The renderer error panel already communicates startup failures.
    }
  };

  return (
    <main
      className="protagonist-experience"
      data-phase={status.phase}
      data-active-view={activeView}
      data-testid="protagonist-experience"
    >
      <section className="protagonist-stage" aria-label="Mira Sunwake protagonist atelier">
        <div ref={viewportRef} className="protagonist-viewport" data-testid="game-viewport" />
        <div className="protagonist-vignette" aria-hidden="true" />
      </section>

      <header className="protagonist-brand">
        <span className="protagonist-brand__mark" aria-hidden="true">
          <span>✦</span>
        </span>
        <div>
          <p className="protagonist-eyebrow">M2 · Premium protagonist</p>
          <h1 className="protagonist-title">
            Mira <em>Sunwake</em>
          </h1>
          <p className="protagonist-tagline">Island Wayfinder · Original protagonist study</p>
        </div>
      </header>

      <aside className="protagonist-panel" aria-label="Protagonist atelier controls" data-testid="protagonist-panel">
        <section className="protagonist-card protagonist-intro">
          <span className="protagonist-kicker">Original protagonist</span>
          <h2>Mira Sunwake</h2>
          <p className="protagonist-role">Island Wayfinder · Botanist Adventurer</p>
          <p className="protagonist-bio">
            A warm-hearted island wayfinder with berry-rose hair, sea-glass eyes, and a petal-stitched kit made for
            tidepool maps and garden discoveries.
          </p>
        </section>

        <section className="protagonist-card protagonist-views">
          <div className="protagonist-card__heading">
            <span className="protagonist-kicker">Inspection views</span>
            <span className="protagonist-view-chip" data-testid="active-view-label">
              {activeLabel}
            </span>
          </div>
          <div className="view-grid" role="group" aria-label="Character inspection views">
            {PROTAGONIST_VIEWS.map((view, index) => {
              const active = view.id === activeView;
              return (
                <button
                  key={view.id}
                  type="button"
                  className={`view-button${active ? ' is-active' : ''}`}
                  data-testid={`view-${view.id}`}
                  aria-pressed={active}
                  onClick={() => selectView(view.id)}
                >
                  <span className="view-button__index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="view-button__icon" aria-hidden="true">
                    {VIEW_ICONS[view.id]}
                  </span>
                  <span>{view.label}</span>
                </button>
              );
            })}
          </div>
          <p className="protagonist-hint">Drag to orbit · scroll to zoom · double-click to reset</p>
        </section>

        {protagonist ? (
          <section className="protagonist-card protagonist-metrics" data-testid="protagonist-metrics">
            <div className="protagonist-card__heading">
              <span className="protagonist-kicker">Asset metrics</span>
              <span className={`protagonist-status protagonist-status--${protagonist.status}`} data-testid="protagonist-status">
                {protagonist.status}
              </span>
            </div>
            <div className="protagonist-metric-grid">
              <div>
                <span>Triangles</span>
                <strong>{protagonist.triangleCount.toLocaleString('en-US')}</strong>
              </div>
              <div>
                <span>Meshes</span>
                <strong>{protagonist.meshCount}</strong>
              </div>
              <div>
                <span>Vertices</span>
                <strong>{protagonist.vertexCount.toLocaleString('en-US')}</strong>
              </div>
              <div>
                <span>Materials</span>
                <strong>{protagonist.materialCount}</strong>
              </div>
              <div>
                <span>Geometries</span>
                <strong>{protagonist.geometryCount}</strong>
              </div>
              <div>
                <span>Generation</span>
                <strong>{protagonist.generationMs.toFixed(1)} ms</strong>
              </div>
            </div>
            <div className="protagonist-wide-metric">
              <span>Bounds · meters</span>
              <code>{protagonist.bounds.size.map((value) => value.toFixed(2)).join(' × ')}</code>
            </div>
            <div className="protagonist-wide-metric">
              <span>Generator</span>
              <code data-testid="protagonist-generator">{protagonist.kind}</code>
            </div>
            {protagonist.issues.length > 0 ? (
              <ul className="protagonist-issues">
                {protagonist.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <section className="protagonist-card protagonist-scope">
          <span className="protagonist-kicker">Milestone scope</span>
          <p>
            <strong>M2 geometry only.</strong> Rigging, skin weights, and animation are intentionally deferred to M3.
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
          Preparing the protagonist atelier…
        </div>
      ) : null}

      {status.phase === 'error' ? (
        <div className="protagonist-error" role="alert">
          <strong>Protagonist atelier unavailable</strong>
          <span>{status.error ?? 'An unknown WebGL startup error occurred.'}</span>
        </div>
      ) : null}
    </main>
  );
}
