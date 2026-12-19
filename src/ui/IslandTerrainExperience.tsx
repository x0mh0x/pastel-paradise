import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ISLAND_VIEWS,
  type IslandViewId,
} from '../camera/IslandShowcaseCamera';
import { Game, INITIAL_GAME_STATUS, type GameStatus } from '../core/Game';
import { BIOME_DENSITY_PRESET_DEFINITIONS } from '../biomes/biomeProfiles';
import type { BiomeDensityPreset } from '../biomes/biomeTypes';
import { DEFAULT_ISLAND_SEED } from '../terrain/terrainConfig';
import type { TerrainMaterialId } from '../terrain/types';
import '../garden.css';
import '../island.css';

const MATERIAL_LABELS: Readonly<Record<TerrainMaterialId, string>> = Object.freeze({
  grass: 'Island grass',
  meadowGrass: 'Meadow grass',
  forestGround: 'Forest floor',
  sandyBeach: 'Sandy beach',
  rockyMountain: 'Alpine rock',
  cliff: 'Cliff stone',
  darkSoil: 'Dark soil',
});

export function IslandTerrainExperience() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [status, setStatus] = useState<Readonly<GameStatus>>(INITIAL_GAME_STATUS);
  const [seedInput, setSeedInput] = useState(DEFAULT_ISLAND_SEED);
  const [selectedRegionId, setSelectedRegionId] = useState('welcome-village');
  const [seedError, setSeedError] = useState<string | null>(null);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;
    const game = new Game({ container, experience: 'island' });
    gameRef.current = game;
    const unsubscribe = game.subscribe(setStatus);
    game.start();
    return () => {
      unsubscribe();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const island = status.island;
  const biome = island?.biome;
  const activeView = island?.activeView ?? 'three-quarter';
  const activeViewLabel =
    ISLAND_VIEWS.find((view) => view.id === activeView)?.label ?? 'Elevated three-quarter';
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
  const memoryMb = island ? island.estimatedMemoryBytes / (1024 * 1024) : 0;
  const biomeMemoryMb = biome ? biome.estimatedMemoryBytes / (1024 * 1024) : 0;

  const selectView = (view: IslandViewId): void => {
    try {
      gameRef.current?.setIslandView(view);
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const selectRegion = (regionId: string, recommendedView: string): void => {
    setSelectedRegionId(regionId);
    selectView(recommendedView as IslandViewId);
  };

  const toggleOverlay = (): void => {
    try {
      gameRef.current?.setIslandRegionOverlayVisible(!(island?.regionOverlayVisible ?? false));
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const toggleBiome = (): void => {
    try {
      gameRef.current?.setIslandBiomeVisible(!(biome?.visible ?? false));
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const toggleVegetation = (): void => {
    try {
      gameRef.current?.setIslandVegetationVisible(!(biome?.vegetationVisible ?? false));
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const toggleDecoration = (): void => {
    try {
      gameRef.current?.setIslandNaturalDecorationVisible(!(biome?.naturalDecorationVisible ?? false));
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const setDensity = (preset: BiomeDensityPreset): void => {
    try {
      gameRef.current?.setIslandBiomeDensity(preset);
    } catch {
      // Startup failures are displayed by the renderer error panel.
    }
  };

  const regenerate = (rawSeed: string): void => {
    const game = gameRef.current;
    if (!game) return;
    const normalized = rawSeed.trim();
    if (!normalized) {
      setSeedError('Enter a seed before regenerating the island.');
      return;
    }
    try {
      game.regenerateIsland(normalized);
      setSeedInput(normalized);
      setSeedError(null);
    } catch (error) {
      setSeedError(error instanceof Error ? error.message : String(error));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    regenerate(seedInput);
  };

  const handleSurprise = (): void => {
    const next = `aurora-isle-${Math.random().toString(36).slice(2, 9)}`;
    setSeedInput(next);
    regenerate(next);
  };

  return (
    <main
      className="garden-experience island-experience"
      data-phase={status.phase}
      data-testid="island-experience"
      data-revision={island?.revision ?? 0}
      data-active-view={activeView}
      data-overlay={island?.regionOverlayVisible ? 'visible' : 'hidden'}
      data-biome-visible={biome?.visible ? 'true' : 'false'}
      data-vegetation-visible={biome?.vegetationVisible ? 'true' : 'false'}
      data-decoration-visible={biome?.naturalDecorationVisible ? 'true' : 'false'}
      data-biome-density={biome?.densityPreset ?? 'balanced'}
    >
      <section className="garden-stage" aria-label="Pastel Paradise M4.1 procedural island terrain showcase">
        <div ref={viewportRef} className="garden-viewport" data-testid="game-viewport" />
        <div className="garden-vignette island-vignette" aria-hidden="true" />
      </section>

      <div className="garden-topbar island-topbar">
        <header className="garden-brand">
          <span className="garden-brand__mark" aria-hidden="true">
            <span>✦</span>
          </span>
          <div>
            <p className="garden-eyebrow">M4.2 · Biome dressing & natural environment</p>
            <h1 className="garden-title">
              Pastel <em>Paradise</em>
            </h1>
            <p className="garden-tagline">Aurora Isle · Dressed island showcase</p>
          </div>
        </header>

        <form className="seed-console island-seed-console" onSubmit={handleSubmit} aria-label="Regenerate island">
          <div className="seed-console__heading">
            <label htmlFor="island-seed">Island seed</label>
            <span>Drag to orbit · scroll to zoom · double-click to reset</span>
          </div>
          <div className="seed-console__row">
            <input
              id="island-seed"
              data-testid="island-seed-input"
              type="text"
              value={seedInput}
              onChange={(event) => setSeedInput(event.target.value)}
              maxLength={96}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={seedError ? true : undefined}
            />
            <button type="submit" className="seed-button seed-button--primary" data-testid="island-regenerate">
              Regenerate
            </button>
            <button
              type="button"
              className="seed-button seed-button--ghost"
              data-testid="island-surprise"
              onClick={handleSurprise}
            >
              Surprise me
            </button>
          </div>
          {seedError ? (
            <p className="seed-console__error" role="alert">
              {seedError}
            </p>
          ) : null}
        </form>
      </div>

      <aside
        className="garden-inspector island-inspector"
        aria-label="Island terrain inspector"
        data-testid="island-inspector"
      >
        <section className="inspector-card island-summary">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Island snapshot</span>
            <span className="revision-chip" data-testid="island-revision">
              Build {island?.revision ?? '—'}
            </span>
          </div>
          <div className="summary-grid island-summary-grid">
            <div>
              <span>Terrain vertices</span>
              <strong data-testid="island-vertices">{island ? island.vertexCount.toLocaleString('en-US') : '—'}</strong>
            </div>
            <div>
              <span>Terrain triangles</span>
              <strong data-testid="island-triangles">
                {island ? island.triangleCount.toLocaleString('en-US') : '—'}
              </strong>
            </div>
            <div>
              <span>Scene triangles</span>
              <strong data-testid="island-scene-triangles">
                {island ? island.sceneTriangleCount.toLocaleString('en-US') : '—'}
              </strong>
            </div>
            <div>
              <span>Meshes</span>
              <strong data-testid="island-meshes">{island?.meshCount ?? '—'}</strong>
            </div>
            <div>
              <span>Material families</span>
              <strong data-testid="island-material-families">{island?.materialFamilyCount ?? '—'}</strong>
            </div>
            <div>
              <span>Generation</span>
              <strong data-testid="island-generation">
                {island ? `${island.generationMs.toFixed(0)} ms` : '—'}
              </strong>
            </div>
          </div>
          <div className="island-wide-metrics">
            <div>
              <span>Estimated memory</span>
              <code data-testid="island-memory">{island ? `${memoryMb.toFixed(2)} MB` : '—'}</code>
            </div>
            <div>
              <span>Elevation range</span>
              <code data-testid="island-height">
                {island ? `${island.minHeight.toFixed(1)} m → +${island.maxHeight.toFixed(1)} m` : '—'}
              </code>
            </div>
          </div>
          <div className="snapshot-seed">
            <span>Active seed</span>
            <code data-testid="island-active-seed">{island?.seed ?? '—'}</code>
          </div>
        </section>

        <section className="inspector-card island-biome-card" data-testid="biome-panel">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Environment dressing</span>
            <span className="revision-chip" data-testid="biome-density-label">
              {biome?.densityLabel ?? 'Balanced'}
            </span>
          </div>
          <div className="summary-grid island-biome-grid">
            <div>
              <span>Instances</span>
              <strong data-testid="biome-instances">{biome?.instanceCount ?? '—'}</strong>
            </div>
            <div>
              <span>Dressing tris</span>
              <strong data-testid="biome-triangles">
                {biome ? biome.triangleCount.toLocaleString('en-US') : '—'}
              </strong>
            </div>
            <div>
              <span>Draw calls</span>
              <strong data-testid="biome-draw-calls">{biome?.drawCalls ?? '—'}</strong>
            </div>
            <div>
              <span>Geometries</span>
              <strong data-testid="biome-geometries">{biome?.uniqueGeometryCount ?? '—'}</strong>
            </div>
            <div>
              <span>Materials</span>
              <strong data-testid="biome-materials">{biome?.uniqueMaterialCount ?? '—'}</strong>
            </div>
            <div>
              <span>Generation</span>
              <strong data-testid="biome-generation">
                {biome ? `${biome.generationMs.toFixed(0)} ms` : '—'}
              </strong>
            </div>
          </div>
          <div className="island-wide-metrics biome-wide-metrics">
            <div>
              <span>Instance memory</span>
              <code data-testid="biome-memory">{biome ? `${biomeMemoryMb.toFixed(2)} MB` : '—'}</code>
            </div>
            <div>
              <span>Flora / decor</span>
              <code data-testid="biome-split">
                {biome ? `${biome.vegetationInstanceCount} / ${biome.naturalDecorationInstanceCount}` : '—'}
              </code>
            </div>
          </div>
          <div className="biome-toggle-grid" role="group" aria-label="Environment visibility">
            <button
              type="button"
              className={`biome-toggle-button${biome?.visible ? ' is-active' : ''}`}
              data-testid="biome-toggle-visibility"
              aria-label="Biome visibility"
              aria-pressed={biome?.visible ?? false}
              onClick={toggleBiome}
            >
              Biomes
            </button>
            <button
              type="button"
              className={`biome-toggle-button${biome?.vegetationVisible ? ' is-active' : ''}`}
              data-testid="biome-toggle-vegetation"
              aria-label="Vegetation visibility"
              aria-pressed={biome?.vegetationVisible ?? false}
              onClick={toggleVegetation}
            >
              Vegetation
            </button>
            <button
              type="button"
              className={`biome-toggle-button${biome?.naturalDecorationVisible ? ' is-active' : ''}`}
              data-testid="biome-toggle-decoration"
              aria-label="Natural decoration visibility"
              aria-pressed={biome?.naturalDecorationVisible ?? false}
              onClick={toggleDecoration}
            >
              Decor
            </button>
          </div>
          <div className="biome-density-row" role="group" aria-label="Dressing density">
            {BIOME_DENSITY_PRESET_DEFINITIONS.map((preset) => {
              const active = biome?.densityPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`biome-density-button${active ? ' is-active' : ''}`}
                  data-testid={`biome-density-${preset.id}`}
                  aria-pressed={active}
                  onClick={() => setDensity(preset.id)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="inspector-card island-views-card">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Inspection views</span>
            <span className="revision-chip island-view-chip" data-testid="island-active-view">
              {activeViewLabel}
            </span>
          </div>
          <div className="island-view-grid" role="group" aria-label="Island inspection views">
            {ISLAND_VIEWS.map((view) => {
              const active = activeView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  className={`island-view-button${active ? ' is-active' : ''}`}
                  data-testid={`island-view-${view.id}`}
                  aria-pressed={active}
                  title={view.label}
                  onClick={() => selectView(view.id)}
                >
                  {view.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="island-hint">Named views reset orbit and zoom · double-click canvas to reset</p>
        </section>

        <section className="inspector-card island-regions-card">
          <div className="inspector-card__heading">
            <span className="inspector-kicker">Planned regions</span>
            <span className="revision-chip" data-testid="island-region-count">
              {island?.regions.length ?? 0} regions
            </span>
          </div>
          <div className="island-region-list" role="list">
            {(island?.regions ?? []).map((region) => {
              const active = selectedRegionId === region.id;
              return (
                <button
                  key={region.id}
                  type="button"
                  role="listitem"
                  className={`island-region-row${active ? ' is-selected' : ''}`}
                  data-testid={`region-${region.id}`}
                  aria-pressed={active}
                  onClick={() => selectRegion(region.id, region.recommendedView)}
                >
                  <span
                    className="island-region-dot"
                    style={{ background: region.overlayColor }}
                    aria-hidden="true"
                  />
                  <span className="island-region-text">
                    <strong>{region.displayName}</strong>
                    <small>
                      {region.terrainIdentity} · {MATERIAL_LABELS[region.materialProfile.dominant]}
                    </small>
                  </span>
                  <span className="island-region-elevation">
                    {region.elevation.min.toFixed(0)}–{region.elevation.max.toFixed(0)} m
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={`island-overlay-toggle${island?.regionOverlayVisible ? ' is-active' : ''}`}
            data-testid="island-overlay-toggle"
            aria-pressed={island?.regionOverlayVisible ?? false}
            onClick={toggleOverlay}
          >
            <span aria-hidden="true">◎</span>
            {island?.regionOverlayVisible ? 'Hide region overlay' : 'Show region overlay'}
          </button>
        </section>
      </aside>

      <footer
        className="garden-telemetry island-telemetry"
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
          Raising Aurora Isle…
        </div>
      ) : null}

      {status.phase === 'error' ? (
        <div className="garden-error" role="alert">
          <strong>Island renderer unavailable</strong>
          <span>{status.error ?? 'An unknown WebGL startup error occurred.'}</span>
        </div>
      ) : null}
    </main>
  );
}
