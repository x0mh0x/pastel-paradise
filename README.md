# Pastel Paradise

> A premium stylized 3D cozy island adventure browser game built with Three.js and procedural 3D asset generation.

Pastel Paradise is an original desktop-browser game in development. The island will eventually invite players to explore six storybook regions, befriend original characters, garden, fish, cook, craft, decorate a home, and uncover gentle stories. Every game asset is authored through a code-first procedural 3D pipeline using TypeScript and Three.js.

**Blender is not part of this project.** There are no Blender scripts, exports, dependencies, or desktop-modeling requirements.

## Milestone status

**M0 — Greenfield Project Foundation: complete and accepted on `main`.**

**M1 — Procedural 3D Asset Framework: implemented and preserved on `m1-procedural-asset-framework`.**

**M2 — Premium Protagonist: implemented, validated, and awaiting review on `m2-premium-protagonist`.**

The project is still a pre-game foundation and character showcase, not a playable island yet. It currently provides:

- Vite + React + strict TypeScript + Three.js application shell.
- Managed WebGL2 rendering lifecycle with color management, ACES tone mapping, soft shadows, resize handling, adaptive quality, telemetry, and deterministic resource disposal.
- Expanded procedural geometry toolkit: parametric/botanical surfaces, organic blobs, branching sweeps, rounded architectural solids, arched frames, curved/bell/gable roofs, deformation, UV normalization, validation, and material-batched composition.
- Production-oriented M1 generator families: cozy cottage, small shop, garden greenhouse, garden shelter, stylized trees, flowering bushes, garden flowers, ground plants, and potted decorative foliage.
- Reusable material presets for painted/natural wood, stone, roof thatch/tile/canvas, ceramic, plant surfaces, petals, leaves, glass, decorative metal, soil, and reserved water.
- Interactive **M1 Asset Validation Garden** with 26 generated assets, material/geometry study trays, live metadata inspector, orbit/zoom, and deterministic seed regeneration.
- Original M2 protagonist **Mira Sunwake**: purpose-built procedural head/face, layered hair with ponytail/ribbon/hairpins, layered island-adventurer outfit, hands/fingers, legs, socks, boots, pouch/charm, and dedicated studio atelier with six inspection views and orbit/zoom controls. Geometry only — rigging/animation are deferred to M3.
- The original M1 validation garden remains available at `/?experience=garden`.
- The original M0 **Foundation Bloom** diagnostic exhibit remains available at `/?experience=prelude`.
- Vitest unit suite and Playwright Microsoft Edge browser tests. GLB export/import was evaluated with a tested optional proof of concept; runtime regeneration remains the source of truth.

## Quick start

Requirements: Node.js 22.12 or newer and npm.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173/`). The default route opens the M2 Protagonist Atelier; use `?experience=garden` for M1 and `?experience=prelude` for M0.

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
  characters/   M2 protagonist geometry, materials, anatomy, hair, outfit, limbs
  geometry/     Parametric/botanical/organic/branching/roof/solid/UV/validation tools
  materials/    Presets, palette, color utilities, cached physical material library
  utilities/    Seeded random source, math, deterministic noise
  buildings/    Cottage, shop, greenhouse, shelter generators + architectural parts
  vegetation/   Trees, bushes, flowers, ground plants, decorative foliage
  world/        M1 AssetGardenWorld + M0 PreludeWorld; future regions live here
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
- [M1_PROCEDURAL_GEOMETRY.md](M1_PROCEDURAL_GEOMETRY.md) — expanded geometry toolkit, validation, composition, and limits.
- [M1_BUILDING_GENERATORS.md](M1_BUILDING_GENERATORS.md) — cottage, shop, greenhouse, shelter configs/construction.
- [M1_VEGETATION_GENERATORS.md](M1_VEGETATION_GENERATORS.md) — trees, bushes, flowers, ground plants, potted foliage.
- [M1_MATERIAL_SYSTEM.md](M1_MATERIAL_SYSTEM.md) — presets, appearance tuning, caching, and shared ownership.
- [M1_ASSET_VALIDATION_GARDEN.md](M1_ASSET_VALIDATION_GARDEN.md) — interactive showcase, metadata inspector, regeneration, lifecycle.
- [M1_ASSET_EXPORT_EVALUATION.md](M1_ASSET_EXPORT_EVALUATION.md) — GLB round-trip results and caching recommendation.
- [M1_TESTING_REPORT.md](M1_TESTING_REPORT.md) — unit/browser evidence and performance observations.
- [M1_IMPLEMENTATION_REPORT.md](M1_IMPLEMENTATION_REPORT.md) — M1 deliverables, validation, limitations, and next steps.
- [docs/M2_IMPLEMENTATION_REPORT.md](docs/M2_IMPLEMENTATION_REPORT.md) — protagonist design, geometry/material architecture, rigging readiness, metrics, validation, limitations, and screenshots.

## Repository

- GitHub: [x0mh0x/pastel-paradise](https://github.com/x0mh0x/pastel-paradise)
- Default branch: `main` (accepted M0 baseline); M1 is preserved on `m1-procedural-asset-framework`; M2 is on `m2-premium-protagonist`
- Visibility: public

M2 stops here for review. Do not begin M3 — rigging and animation — until the user explicitly approves it.
