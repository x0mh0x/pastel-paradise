# M0 — Project Foundation

## 1. Purpose and scope

Pastel Paradise is a greenfield, original 3D cozy island adventure for desktop browsers. M0 establishes a clean technical and artistic foundation that later milestones can extend without reusing or migrating any earlier game project.

M0 deliberately does **not** implement characters, terrain, six playable regions, player controls, quests, inventory, physics, audio, or persistence. Instead it proves the foundations those systems depend on:

- A fresh public GitHub repository and local Git history on `main`.
- Vite, React, strict TypeScript, and Three.js with locked dependency versions.
- A renderer that actually initializes WebGL2, runs an animation loop, handles resize, and disposes GPU resources.
- A reusable, deterministic, code-first procedural asset architecture.
- A small diagnostic exhibit that exercises that architecture without pretending to be finished production art.
- Unit and browser verification that can be repeated locally.

## 2. Absolute asset-production rule

**Blender is prohibited in Pastel Paradise.** Do not add Blender installation steps, `.blend` files, Blender Python scripts, Blender exports, or workflows that require a user to model objects manually in Blender. Do not replace Blender with another mandatory desktop 3D modeling program.

All production characters, buildings, vegetation, furniture, props, and effects are authored as deterministic TypeScript/Three.js generators in this repository. Optional serialized runtime outputs, if introduced later, must be produced by project tooling from those generators.

## 3. Technical baseline

| Concern | Choice |
| --- | --- |
| Language | TypeScript `7.1.2`, `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` |
| Build tool | Vite `8.4.4` with `@vitejs/plugin-react` `6.3.1` |
| UI shell | React `19.3.1`, React DOM `19.3.1` |
| 3D engine | Three.js `0.187.0` with bundled addons and `@types/three` |
| Unit tests | Vitest `5.1.2`, Node environment |
| Browser smoke test | Playwright `1.66.1`, installed Microsoft Edge channel |
| Typography | Bundled Fredoka Variable and Nunito Variable `5.3.1` |
| Package manager | npm with committed `package-lock.json` |
| Module format | ESM (`"type": "module"`) |
| Target | Modern desktop browsers with WebGL2 |

Dependency rationale is recorded in [M0_DEPENDENCY_DECISIONS.md](M0_DEPENDENCY_DECISIONS.md).

## 4. Repository and local layout

```text
pastel-paradise/
  public/
    assets/
      generated/         Optional future serialized caches; ignored by Git
      README.md          Asset organization policy
    favicon.svg
  src/
    app/                 React composition surface
    audio/               Reserved for M10+
    buildings/           Reserved for M5
    camera/              PreludeCamera; replaced by third-person rig in M6
    characters/          Reserved for M2–M3
    core/                Game, WorldRuntime, DisposalRegistry
    crafting/            Reserved for M8+
    data/                Typed non-gameplay catalogs (six regions)
    gameplay/            Reserved for M6+
    geometry/            Reusable procedural geometry toolkit
    housing/             Reserved for M8+
    inventory/           Reserved for M8
    materials/           Palette and material generation
    persistence/         Reserved for M11
    player/              Reserved for M6
    procedural/          Generator contracts, registry, diagnostic exhibit
    props/               Reserved for M5
    quests/              Reserved for M8
    rendering/           RendererEngine, RenderLoop, AdaptiveQualityController
    ui/                  React HUD/status presentation only
    utilities/           SeededRandom and math helpers
    vegetation/          Reserved for M4–M5
    world/               PreludeWorld; future region composition
  tests/
    e2e/                 Playwright Edge smoke test
    unit/                Vitest suites
  M0_*.md                Milestone documentation
```

Reserved folders contain only `.gitkeep` until their milestone. They are boundaries, not claims of implemented gameplay.

## 5. Rendering lifecycle

1. React mounts `FoundationExperience` and provides a full-viewport container.
2. `Game` creates `PreludeWorld`, `PreludeCamera`, and `RendererEngine`.
3. `RendererEngine` creates a `THREE.WebGLRenderer` with an attached canvas, configures sRGB output, ACES filmic tone mapping, transparent clear, and PCF soft shadows.
4. `ResizeObserver` and a window resize fallback synchronize canvas size, device pixel ratio, and camera aspect.
5. `RenderLoop` schedules `requestAnimationFrame`, clamps long pauses, and reports delta/elapsed time.
6. Each frame updates camera/world, renders, and samples frame time into `AdaptiveQualityController`.
7. Renderer telemetry is throttled to about two updates per second and pushed through `Game` as an immutable snapshot to React.
8. On unmount, `Game.dispose()` stops the loop, disposes the renderer and its WebGL context, removes the canvas, disposes procedural geometry/materials, and clears the scene.

The full design is in [M0_ARCHITECTURE.md](M0_ARCHITECTURE.md).

## 6. Coding standards

- TypeScript strict mode is mandatory; avoid `any`, unchecked casts, and suppressed diagnostics.
- Use `import type` for type-only imports (`verbatimModuleSyntax`).
- Rendering code must not import procedural generators, gameplay, or React. UI must not manipulate Three.js objects.
- Procedural generators are pure with respect to external state: inputs are typed config + seeded `RandomSource`; outputs are fresh, owned instances.
- Every GPU resource must have an owner and deterministic disposal path.
- Material and color choices go through named palette/material-library keys rather than scattered literals where practical.
- Asset variation comes from `SeededRandom` streams derived from stable string seeds; never use `Math.random()` in generators.
- Prefer custom geometry and reusable modeling utilities over assembling final art from basic primitives.
- Keep functions focused, exports intentional, and files small enough to reason about.
- No secrets, `.env` files, generated `dist/`, test reports, Playwright traces, or large unoptimized binaries belong in Git.
- User-facing changes are validated with `npm run typecheck`, `npm test`, `npm run build`, and browser smoke verification.

Editor defaults live in `.editorconfig`; line-ending rules live in `.gitattributes`; generated and local-only paths are excluded in `.gitignore`.

## 7. Asset organization

- `src/geometry/` contains reusable low-level modeling utilities.
- `src/materials/` contains palette definitions and material generation.
- `src/procedural/` contains generator contracts and registration.
- Domain folders such as `characters/`, `buildings/`, `vegetation/`, and `props/` will hold purpose-built generators for those families.
- `public/assets/` is for small runtime static files such as icons and fonts. `public/assets/generated/` is reserved for optional serialized outputs and is ignored by Git.
- No hand-modeled or third-party art assets are introduced in M0.

## 8. M0 acceptance checklist

| Criterion | Status | Evidence |
| --- | --- | --- |
| New project initialized | Pass | Fresh `pastel-paradise` directory and public repository |
| Git repository initialized on `main` | Pass | Local Git history, initial commit, remote verification in completion report |
| TypeScript configured | Pass | `tsconfig.json`, `npm run typecheck` exits 0 |
| Three.js initialized | Pass | `RendererEngine` and live WebGL2 canvas |
| React configured | Pass | `src/main.tsx`, `src/app/App.tsx`, `FoundationExperience` |
| Browser application starts | Pass | Vite dev/preview plus Playwright Edge smoke test |
| WebGL renderer initializes | Pass | Smoke test observes WebGL2 context and status `running` |
| Rendering loop works | Pass | Live FPS telemetry and animated exhibit |
| Resize handling works | Pass | Playwright verifies canvas resizes to 1024×640 |
| Resource disposal architecture exists | Pass | `DisposalRegistry`, asset/library disposal, renderer teardown |
| Procedural asset architecture exists | Pass | `defineProceduralAsset`, registry, seeded RNG, geometry toolkit, exhibit |
| No Blender dependency | Pass | No Blender packages, files, scripts, or workflow steps |
| No mandatory external modeling software | Pass | All M0 geometry is generated at runtime in TypeScript |
| Test infrastructure configured | Pass | Vitest unit suite and Playwright smoke test |
| Production build passes | Pass | `npm run build` exits 0; one non-blocking chunk-size warning |
| All required documentation created | Pass | Nine `M0_*.md` documents plus `README.md` |

M0 does not claim any gameplay or production-art readiness. See [M0_IMPLEMENTATION_REPORT.md](M0_IMPLEMENTATION_REPORT.md) for exact validation output, limitations, and next steps.
