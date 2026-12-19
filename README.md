# Pastel Paradise

> A premium stylized 3D cozy island adventure browser game built with Three.js and procedural 3D asset generation.

Pastel Paradise is an original desktop-browser game in development. The island will eventually invite players to explore six storybook regions, befriend original characters, garden, fish, cook, craft, decorate a home, and uncover gentle stories. Every game asset is authored through a code-first procedural 3D pipeline using TypeScript and Three.js.

**Blender is not part of this project.** There are no Blender scripts, exports, dependencies, or desktop-modeling requirements.

## Milestone status

**M0 — Greenfield Project Foundation: complete and awaiting approval before M1.**

The repository currently contains the production foundation, not a playable game:

- Vite + React + strict TypeScript + Three.js application shell.
- Managed WebGL2 rendering lifecycle with color management, ACES tone mapping, soft shadows, resize handling, adaptive quality, telemetry, and deterministic resource disposal.
- Reusable procedural asset framework with seeded randomness, material library, geometry toolkit, metadata, and disposal ownership.
- One clearly labeled diagnostic exhibit, **Foundation Bloom**, generated entirely in code to exercise the renderer and procedural pipeline. It is not production game art.
- Vitest unit suite and Playwright Microsoft Edge browser smoke test.

## Quick start

Requirements: Node.js 22.12 or newer and npm.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173/`).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run typecheck` | Validate strict TypeScript without emitting files. |
| `npm test` | Run Vitest unit tests. |
| `npm run test:e2e` | Run the Playwright smoke test against the production preview using installed Microsoft Edge. |
| `npm run build` | Produce the production bundle in `dist/`. |
| `npm run preview` | Serve the production bundle locally. |
| `npm run validate` | Run typecheck, unit tests, and production build in sequence. |

The Playwright smoke test needs Microsoft Edge installed. It launches the `msedge` channel and does not download another browser.

## Foundation architecture at a glance

```text
src/
  app/          React mount surface
  ui/           HUD and telemetry presentation only
  core/         Game composition root, runtime contract, disposal registry
  rendering/    WebGLRenderer lifecycle, render loop, adaptive quality
  camera/       M0 exhibit framing camera (future third-person rig replaces it)
  procedural/   Generator contracts, registry, deterministic diagnostic exhibit
  geometry/     Reusable BufferGeometry, parametric, sweep, lathe, extrusion, UV, color tools
  materials/    Named pastel palette and physical material library
  utilities/    Seeded random source and math helpers
  world/        M0 diagnostic PreludeWorld; future region systems live here
  data/         Typed architectural catalogs such as the six regions
  characters/ buildings/ vegetation/ props/ player/ gameplay/ inventory/ quests/
  crafting/ housing/ audio/ persistence/   Reserved domain boundaries
```

Rendering, procedural generation, world content, and React UI remain separate. `Game` connects a `WorldRuntime` to `RendererEngine` and exposes an immutable status snapshot; the React layer only presents that snapshot.

## Documentation

- [M0_PROJECT_FOUNDATION.md](M0_PROJECT_FOUNDATION.md) — scope, baseline, structure, standards, acceptance checklist.
- [M0_ARCHITECTURE.md](M0_ARCHITECTURE.md) — runtime layers, rendering lifecycle, ownership, and extension points.
- [M0_PROCEDURAL_ASSET_PIPELINE.md](M0_PROCEDURAL_ASSET_PIPELINE.md) — no-Blender asset production architecture and toolkit status.
- [M0_CHARACTER_SYSTEM_DESIGN.md](M0_CHARACTER_SYSTEM_DESIGN.md) — planned protagonist and NPC construction, rigging, and animation system.
- [M0_WORLD_ARCHITECTURE.md](M0_WORLD_ARCHITECTURE.md) — six-region island plan and world composition model.
- [M0_DEPENDENCY_DECISIONS.md](M0_DEPENDENCY_DECISIONS.md) — selected, deferred, and rejected dependencies.
- [M0_TESTING_STRATEGY.md](M0_TESTING_STRATEGY.md) — M0 validation evidence and future test pyramid.
- [M0_ROADMAP.md](M0_ROADMAP.md) — milestones M0 through M12 with M1 entry criteria.
- [M0_IMPLEMENTATION_REPORT.md](M0_IMPLEMENTATION_REPORT.md) — changed files, validation results, limitations, and recommendation.

## Repository

- GitHub: [x0mh0x/pastel-paradise](https://github.com/x0mh0x/pastel-paradise)
- Default branch: `main`
- Visibility: public

M0 ends here. M1 — the production procedural 3D asset framework — begins only after explicit user approval.
