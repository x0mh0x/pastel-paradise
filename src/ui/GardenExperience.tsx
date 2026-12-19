import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from '../core/Game';
import { DEFAULT_GARDEN_SEED } from '../world/AssetGardenWorld';
import type { GardenAssetCategory, GardenAssetRecord } from '../world/gardenTypes';
import '../garden.css';

const CATEGORY_LABELS: Readonly<Record<GardenAssetCategory, string>> = Object.freeze({
  building: 'Building',
  tree: 'Tree',
  bush: 'Bush',
  flower: 'Flower',
  'ground-plant': 'Ground plant',
  'decorative-foliage': 'Decorative foliage',
  'material-study': 'Material study',
  'geometry-study': 'Geometry study',
});

const CATEGORY_COLORS: Readonly<Record<GardenAssetCategory, string>> = Object.freeze({
  building: '#f59ab8',
  tree: '#6fcaa4',
  bush: '#8ed9a9',
  flower: '#f5b86a',
  'ground-plant': '#7bc7a0',
  'decorative-foliage': '#8fc8e8',
  'material-study': '#f2c96d',
  'geometry-study': '#b69cff',
});

export function GardenExperience() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [status, setStatus] = useState<Readonly<GameStatus>>(INITIAL_GAME_STATUS);
  const [seedInput, setSeedInput] = useState(DEFAULT_GARDEN_SEED);
  const [selectedId, setSelectedId] = useState('cozy-cottage');
  const [regenerationError, setRegenerationError] = useState<string | null>(null);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;

    const game = new Game({ container, experience: 'garden', gardenSeed: DEFAULT_GARDEN_SEED });
    gameRef.current = game;
    const unsubscribe = game.subscribe(setStatus);
    game.start();
    return () => {
      unsubscribe();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const garden = status.garden;
  const assets = garden?.assets ?? [];
  const selected = assets.find((asset) => asset.id === selectedId) ?? assets[0];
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

  const regenerate = (rawSeed: string): void => {
    const game = gameRef.current;
    if (!game) return;
    const normalized = rawSeed.trim();
    if (!normalized) {
      setRegenerationError('Enter a seed before regenerating.');
      return;
    }
    try {
      game.regenerateGarden(normalized);
      setSeedInput(normalized);
      setRegenerationError(null);
    } catch (error) {
      setRegenerationError(error instanceof Error ? error.message : String(error));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    regenerate(seedInput);
  };

  const handleSurprise = (): void => {
    const next = `garden-${Math.random().toString(36).slice(2, 9)}`;
    setSeedInput(next);
    regenerate(next);
  };

  return (
    <main
      className="garden-experience"
      data-phase={status.phase}
      data-testid="garden-experience"
      data-revision={garden?.revision ?? 0}
    >
      <section className="garden-stage" aria-label="Pastel Paradise M1 asset validation garden">
        <div ref={viewportRef} className="garden-viewport" data-testid="game-viewport" />
        <div className="garden-vignette" aria-hidden="true" />
      </section>

      <div className="garden-topbar">
        <header className="garden-brand">
          <span className="garden-brand__mark" aria-hidden="true">
            <span>✦</span>
          </span>
          <div>
            <p className="garden-eyebrow">M1 · Procedural asset framework</p>
            <h1 className="garden-title">
              Pastel <em>Paradise</em>
            </h1>
            <p className="garden-tagline">Asset validation garden · Developer showcase</p>
          </div>
        </header>

        <form className="seed-console" onSubmit={handleSubmit} aria-label="Regenerate garden">
          <div className="seed-console__heading">
            <label htmlFor="garden-seed">Grow a new garden</label>
            <span>Drag to orbit · scroll to zoom · double-click to reset</span>
          </div>
          <div className="seed-console__row">
            <input
              id="garden-seed"
              data-testid="seed-input"
              type="text"
              value={seedInput}
              onChange={(event) => setSeedInput(event.target.value)}
              maxLength={96}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={regenerationError ? true : undefined}
            />
            <button type="submit" className="seed-button seed-button--primary" data-testid="regenerate-button">
              Regenerate
            </button>
            <button
              type="button"
              className="seed-button seed-button--ghost"
              data-testid="surprise-button"
              onClick={handleSurprise}
            >
              Surprise me
            </button>
          </div>
          {regenerationError ? (
            <p className="seed-console__error" role="alert">
              {regenerationError}
            </p>
          ) : null}
        </form>
      </div>

      <aside className="garden-inspector" aria-label="Asset inspector" data-testid="garden-inspector">
        <section className="inspector-card inspector-summary">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Garden snapshot</span>
            <span className="revision-chip" data-testid="garden-revision">
              Build {garden?.revision ?? '—'}
            </span>
          </div>
          <div className="summary-grid">
            <div>
              <span>Assets</span>
              <strong data-testid="asset-count">{assets.length || '—'}</strong>
            </div>
            <div>
              <span>Triangles</span>
              <strong data-testid="garden-triangles">
                {garden ? garden.totalTriangles.toLocaleString('en-US') : '—'}
              </strong>
            </div>
            <div>
              <span>Meshes</span>
              <strong>{garden ? garden.totalMeshes.toLocaleString('en-US') : '—'}</strong>
            </div>
            <div>
              <span>Materials</span>
              <strong>{garden?.totalMaterialKeys ?? '—'}</strong>
            </div>
            <div>
              <span>Geometries</span>
              <strong>{garden?.totalGeometryCount ?? '—'}</strong>
            </div>
            <div>
              <span>Generation</span>
              <strong>{garden ? `${garden.totalGenerationMs.toFixed(1)} ms` : '—'}</strong>
            </div>
          </div>
          <div className="snapshot-seed">
            <span>Active seed</span>
            <code data-testid="active-seed">{garden?.seed ?? '—'}</code>
          </div>
        </section>

        {selected ? (
          <section className="inspector-card asset-detail" data-testid="asset-detail" data-asset-id={selected.id}>
            <div className="detail-heading">
              <div>
                <span className="inspector-kicker">{CATEGORY_LABELS[selected.category]}</span>
                <h2>{selected.label}</h2>
              </div>
              <span
                className={`status-badge status-badge--${selected.generationStatus}`}
                data-testid="asset-status"
              >
                {selected.generationStatus}
              </span>
            </div>
            <p className="generator-kind">{selected.generator}</p>
            <dl className="detail-grid">
              <div>
                <dt>Meshes</dt>
                <dd>{selected.meshCount}</dd>
              </div>
              <div>
                <dt>Triangles</dt>
                <dd>{selected.triangleCount.toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt>Vertices</dt>
                <dd>{selected.vertexCount.toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt>Materials</dt>
                <dd>{selected.materialCount}</dd>
              </div>
              <div>
                <dt>Geometries</dt>
                <dd>{selected.geometryCount}</dd>
              </div>
              <div>
                <dt>Generation</dt>
                <dd>{selected.generationMs.toFixed(2)} ms</dd>
              </div>
            </dl>
            <div className="seed-readout">
              <span>Asset seed</span>
              <code data-testid="selected-asset-seed">{selected.seed}</code>
            </div>
            <BoundsReadout asset={selected} />
            {selected.issues.length > 0 ? (
              <ul className="issue-list">
                {selected.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <section className="inspector-card asset-catalog">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Generated catalog</span>
            <span className="catalog-count">{assets.length} assets</span>
          </div>
          <div className="asset-list" role="list">
            {assets.map((asset) => {
              const active = selected?.id === asset.id;
              return (
                <button
                  key={asset.id}
                  type="button"
                  role="listitem"
                  className={`asset-row${active ? ' is-selected' : ''}`}
                  data-testid={`asset-row-${asset.id}`}
                  data-status={asset.generationStatus}
                  aria-pressed={active}
                  onClick={() => setSelectedId(asset.id)}
                >
                  <span
                    className="asset-row__dot"
                    style={{ background: CATEGORY_COLORS[asset.category] }}
                    aria-hidden="true"
                  />
                  <span className="asset-row__text">
                    <strong>{asset.label}</strong>
                    <small>
                      {CATEGORY_LABELS[asset.category]} · {asset.triangleCount.toLocaleString('en-US')} tris
                    </small>
                  </span>
                  <span className="asset-row__status" aria-label={asset.generationStatus}>
                    {asset.generationStatus === 'ready' ? '✓' : asset.generationStatus === 'invalid' ? '!' : '×'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {garden ? (
          <section className="inspector-card library-card">
            <span className="inspector-kicker">Material presets</span>
            <div className="tag-row">
              {garden.materialPresets.map((preset) => (
                <span key={preset} className="library-tag">
                  {humanize(preset)}
                </span>
              ))}
            </div>
            <span className="inspector-kicker library-card__second">Geometry studies</span>
            <div className="tag-row">
              {garden.geometryExamples.map((example) => (
                <span key={example} className="library-tag library-tag--geometry">
                  {example}
                </span>
              ))}
            </div>
          </section>
        ) : null}
      </aside>

      <footer
        className="garden-telemetry"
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
        <div className="garden-loading" role="status">
          Planting the validation garden…
        </div>
      ) : null}

      {status.phase === 'error' ? (
        <div className="garden-error" role="alert">
          <strong>Garden renderer unavailable</strong>
          <span>{status.error ?? 'An unknown WebGL startup error occurred.'}</span>
        </div>
      ) : null}
    </main>
  );
}

function BoundsReadout({ asset }: { readonly asset: GardenAssetRecord }) {
  return (
    <div className="bounds-readout">
      <span className="bounds-readout__title">Local bounds · meters</span>
      <div className="bounds-grid">
        <div>
          <span>min</span>
          <code>{formatVector(asset.bounds.min)}</code>
        </div>
        <div>
          <span>max</span>
          <code>{formatVector(asset.bounds.max)}</code>
        </div>
        <div>
          <span>size</span>
          <code>{formatVector(asset.bounds.size)}</code>
        </div>
      </div>
    </div>
  );
}

function formatVector(values: readonly [number, number, number]): string {
  return values.map((value) => value.toFixed(2)).join(', ');
}

function humanize(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (character) => character.toUpperCase());
}
