# M0 — Dependency Decisions

## 1. Selection policy

Dependencies were selected deliberately on 2026-12-19 rather than installed blindly:

- Runtime libraries must serve the desktop browser game directly.
- Tooling must support strict TypeScript, fast local feedback, deterministic tests, and production bundling.
- Versions were checked against the npm registry and installed together; `package-lock.json` records the exact resolved graph.
- Major versions are pinned with caret ranges in `package.json`; the lockfile is committed for reproducible installs.
- No package requires Blender or another desktop 3D modeling application.
- `npm install` reported 60 packages added, 0 vulnerabilities.

## 2. Installed runtime dependencies

| Package | Installed version | Purpose | Why chosen |
| --- | --- | --- | --- |
| `three` | `0.187.0` | WebGL renderer, scene graph, cameras, lights, materials, geometry primitives/algorithms, `AnimationMixer`, `GLTFLoader` addon namespace, math types. | Required engine for the game's 3D rendering and procedural geometry. Current stable release checked at setup. |
| `react` | `19.3.1` | Declarative UI component model for HUD, menus, prompts, and status presentation. | Preferred UI architecture; stable current major with strong TypeScript support. |
| `react-dom` | `19.3.1` | Browser DOM renderer for React. | Required pair for React web applications. |
| `@fontsource-variable/fredoka` | `5.3.1` | Self-hosted rounded display font for brand and telemetry labels. | Gives the shell a warm storybook/kawaii-adjacent voice without external font CDN requests; packaged as local WOFF2 assets. |
| `@fontsource-variable/nunito` | `5.3.1` | Self-hosted readable rounded body font. | Complements Fredoka with friendly, legible UI copy and local/offline reliability. |

### 2.1 Three.js submodules

The following preferred capabilities are supplied by the `three` package rather than separate dependencies:

- `WebGLRenderer`, `Scene`, `PerspectiveCamera`, lights, shadow maps, tone mapping, color management.
- `BufferGeometry`, `ExtrudeGeometry`, `LatheGeometry`, curves and math classes.
- `AnimationMixer` for future character animation.
- `GLTFLoader` and `BufferGeometryUtils` through `three/addons/...` when needed.

## 3. Installed development dependencies

| Package | Installed version | Purpose | Why chosen |
| --- | --- | --- | --- |
| `vite` | `8.4.4` | Dev server, ESM transform, optimized production bundling. | Current stable, fast feedback, first-class TypeScript/React support, simple static asset pipeline. |
| `@vitejs/plugin-react` | `6.3.1` | React JSX transform/fast refresh integration for Vite. | Official React plugin matched to Vite 8. |
| `typescript` | `7.1.2` | Strict type checking and editor language services. | Current stable checked at setup; `tsc --noEmit` gates the foundation. |
| `vitest` | `5.1.2` | Fast unit test runner integrated with Vite's transform pipeline. | Preferred unit framework; native ESM/TypeScript support and deterministic Node tests. |
| `@playwright/test` | `1.66.1` | Real-browser end-to-end smoke testing. | Preferred browser test framework; drives installed Microsoft Edge channel for WebGL2/resize verification without bundling a browser into the project. |
| `@types/node` | `26.6.12` | Node API typings for config/tooling files. | Node 26 is the local runtime; types keep config files strict. |
| `@types/react` | `19.3.4` | React type definitions. | Required for strict TSX. |
| `@types/react-dom` | `19.3.0` | React DOM type definitions. | Required for `createRoot` and DOM typings. |
| `@types/three` | `0.187.0` | Three.js TypeScript declarations including addons. | Keeps engine usage strictly typed; version aligned with `three`. |

## 4. Platform APIs used without packages

| Capability | Mechanism | Decision |
| --- | --- | --- |
| Persistence | Browser IndexedDB | Planned M11. No wrapper dependency yet; a small typed repository around IndexedDB can be added when save schema exists. |
| Animation | `THREE.AnimationMixer` | Included in Three.js; used from M3. |
| Asset loading | `THREE.GLTFLoader` | Included as Three addon for future serialized outputs. |
| Resize observation | `ResizeObserver` | Native browser API with window resize fallback. |
| Accessibility motion | `matchMedia('(prefers-reduced-motion: reduce)')` | Native browser API. |

## 5. Evaluated but deliberately deferred

| Package | Version checked | Planned role | Why not installed in M0 |
| --- | --- | --- | --- |
| `@dimforge/rapier3d-compat` | `0.21.0` | Character/world collision, terrain queries, physics-driven interactions. | M0 has no player, terrain, or collision. Installing unused WASM/physics code would inflate dependencies before integration requirements are known. Add in M6 (or earlier only when a concrete collision need is implemented) and document bundle impact. |

No state-management, CSS framework, animation tweening, physics wrapper, UI kit, or asset-loading wrapper is installed in M0. React local state plus the small `Game` subscription is sufficient; CSS is authored directly for full visual control.

## 6. Explicitly excluded

- **Blender** and any `.blend`/Blender Python workflow: prohibited by project mandate.
- Desktop modeling SDKs or mandatory external modeling tools: excluded by the code-first procedural pipeline.
- Heavy post-processing stacks: not needed for M0; evaluate only when art direction requires them and budgets allow.
- External font CDNs: avoided for privacy, offline reliability, and stable screenshots; fonts are bundled locally.

## 7. Supply-chain and bundle notes

- `package-lock.json` is committed. Use `npm ci` in clean/CI environments once CI exists.
- `npm audit` at installation reported 0 vulnerabilities.
- Production M0 JS bundle is dominated by Three.js plus React and measured 777.26 kB minified (207.56 kB gzip). Vite emits a non-blocking >500 kB chunk advisory.
- The M0 build is a single application chunk. Code splitting is intentionally deferred until real gameplay modules exist; M11/M12 will evaluate manual vendor chunking, dynamic imports for later systems, and tree-shaking audits.
- Importing the font packages currently includes their available variable subsets. A later optimization can import only required Latin subsets if bundle review warrants it.
- No generated `dist/`, `node_modules/`, test report, or browser profile is committed.

## 8. Maintenance policy

- Update dependencies intentionally in small batches, rerun `npm run validate`, `npm run test:e2e`, and review bundle/visual changes.
- Keep `three` and `@types/three` aligned; keep React and its type packages on compatible majors.
- Do not add a dependency for a small utility already covered by platform APIs or project code without documenting the decision here or in a later dependency report.
- Every new major runtime dependency must have a named purpose, owner milestone, bundle impact, and removal/alternatives rationale.
