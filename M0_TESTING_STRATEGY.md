# M0 — Testing Strategy

## 1. Goals

Testing in Pastel Paradise protects four things that become expensive to retrofit later:

1. **Determinism** — the same generator config and seed produce the same asset.
2. **Mathematical correctness** — geometry has valid attributes, finite normals, sensible bounds, and reusable behavior.
3. **Runtime integrity** — the real browser initializes WebGL2, renders continuously, resizes, reports telemetry, and disposes resources.
4. **Architectural boundaries** — rendering, procedural generation, world logic, and UI stay independently testable.

M0 favors a small number of meaningful tests over shallow coverage percentages.

## 2. Test pyramid

```text
                 ┌──────────────────────────────┐
                 │ Real-browser smoke (Playwright) │  few, high confidence
                 └──────────────┬───────────────┘
                                │
                 ┌──────────────┴───────────────┐
                 │ Integration/diagnostic worlds │  later milestones
                 └──────────────┬───────────────┘
                                │
                 ┌──────────────┴───────────────┐
                 │ Unit tests (Vitest)            │  many, fast, deterministic
                 └──────────────────────────────┘
```

- **Unit tests** run in Node without a browser and validate pure logic/geometry.
- **Browser smoke tests** run against the production build in installed Microsoft Edge via Playwright.
- **Visual verification** captures a screenshot from the browser run for human review. M0 reviewed the rendered pastel exhibit, HUD typography, telemetry, and framing.
- Future milestones add visual regression, gameplay integration, persistence, performance, and accessibility suites as those systems appear.

## 3. M0 unit suite

Command: `npm test` (Vitest `5.1.2`, Node environment, `tests/unit/**/*.test.ts`).

| File | Focus | Key assertions |
| --- | --- | --- |
| `SeededRandom.test.ts` | Determinism and RNG safety | same seed repeats; different seeds diverge; range/integer bounds; chance edges; pick/empty errors; fork reproducibility and parent independence. |
| `geometry.test.ts` | Geometry toolkit | parametric grid counts, UV/color/normal attributes, finite outward normals, bounds; builder completeness errors; variable-radius curved sweep counts/bounds/finite normals; lathe bounds; rounded extrusion plus planar UVs; vertical gradient values; vertex welding. |
| `AdaptiveQualityController.test.ts` | Frame-time governor | high→medium→low transitions under sustained slow frames; cooldown; recovery hysteresis; pixel-ratio caps; invalid samples ignored; invalid DPR rejected. |
| `RenderLoop.test.ts` | Animation loop lifecycle | first-frame zero delta; frame timing; long-pause clamp; elapsed accumulation; stop cancels scheduling; repeated start/stop idempotence. |
| `DisposalRegistry.test.ts` | Resource ownership | tracked disposables called exactly once; cleanup callbacks; cancellation; idempotent registry disposal; post-dispose tracking throws. |
| `ProceduralAsset.test.ts` | Asset framework and exhibit | deterministic metadata/build for Foundation Bloom; 24 meshes; >5,000 triangles/vertices; bounds; rotor/pearl/pedestal presence; invalid config rejection; registry registration/duplicates/missing kinds. |

### 3.1 Verified M0 result

```text
Test Files  6 passed (6)
Tests       18 passed (18)
```

The default Foundation Bloom configuration reports **24 meshes, 11,904 triangles**, and is deterministically reproducible for a fixed seed.

## 4. M0 browser smoke test

Command: `npm run test:e2e` (Playwright `1.66.1`).

Configuration (`playwright.config.ts`):

- Project name `edge`, using `devices['Desktop Edge']` with `channel: 'msedge'`.
- Starts `npm run preview` as `webServer` against `http://127.0.0.1:4173`.
- `reuseExistingServer` outside CI, one worker, list reporter, trace retained on failure.
- Does not download Chromium/Firefox/WebKit; uses the installed Edge browser.
- In managed sandbox environments, Edge may need to be launched outside the filesystem/process sandbox; normal local development runs the command directly.

`tests/e2e/foundation.spec.ts` verifies:

1. Page navigates and runtime reaches `data-phase="running"` within 15 seconds.
2. Telemetry shows `WebGL 2`.
3. Geometry telemetry shows a triangle count.
4. Live loop shows a positive FPS value (proves frames are advancing).
5. `canvas.game-canvas` is visible and larger than 800×500 at default desktop viewport.
6. Canvas drawing buffer has positive width/height and `canvas.getContext('webgl2')` is non-null.
7. Screenshot is captured to ignored `test-results/foundation-render.png` for visual review.
8. Viewport resized to 1024×640 updates canvas CSS bounds to exactly 1024×640, proving resize handling.
9. No console errors or uncaught page errors occurred during the run.

### 4.1 Verified M0 result

```text
Running 1 test using 1 worker
ok 1 [edge] › tests\e2e\foundation.spec.ts › boots the WebGL foundation preview and responds to resize
1 passed
```

Observed rendered telemetry during verification: WebGL 2, live FPS in the 48–60 range under headless Edge software rendering, quality `High · 1×`, 24 meshes, 11,904 exhibit triangles. FPS is environment-dependent and is not treated as a benchmark.

## 5. Static and build validation

| Gate | Command | Verified M0 result |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` (`tsc --noEmit`) | Exit 0, no diagnostics. |
| Unit tests | `npm test` | 6 files, 18 tests passed. |
| Production build | `npm run build` (`vite build`) | Exit 0; 44 modules transformed; `dist/index.html`, CSS, fonts, JS emitted. Non-blocking >500 kB chunk advisory because initial JS is 777.26 kB minified / 207.56 kB gzip. |
| Browser smoke | `npm run test:e2e` | 1 Edge test passed, including resize and no console/page errors. |
| Dependency audit | `npm install` audit output | 0 vulnerabilities at install time. |
| Combined local gate | `npm run validate` | Runs typecheck + unit + build sequentially. |

## 6. What is intentionally not tested yet

- No character, terrain, gameplay, inventory, quest, physics, audio, or persistence tests exist because those systems are not implemented in M0.
- No CI workflow is configured yet; commands are local and deterministic.
- No cross-browser matrix yet; Edge is the development verification browser. Chrome/Firefox/Safari compatibility belongs to release hardening.
- No visual pixel-diff baseline is committed yet because the M0 exhibit is diagnostic and intentionally art-directable; M2+ hero/character visuals will justify snapshot baselines.
- No performance regression threshold is enforced from software-rendered headless FPS. Real GPU benchmarks come with M4/M11 workloads.

## 7. Future test expansion by milestone

| Milestone | Additions |
| --- | --- |
| M1 | Golden geometry hashes/metadata per generator revision; config override tests; serialization round-trip if introduced; toolkit composition tests; multi-asset validation world smoke. |
| M2 | Protagonist part invariants, silhouette/turntable screenshots, material/outfit validation, triangle budgets. |
| M3 | Skeleton hierarchy, normalized weights, clip duration/pose finiteness, animation blending smoke tests. |
| M4 | Terrain determinism, height/normal sampling, region masks, instancing counts, shoreline bounds. |
| M5 | Generator parameter sweeps, placement clearance, village asset budgets, visual review scenes. |
| M6 | Player movement/camera/collision integration, Rapier world smoke, input mapping tests. |
| M7–M9 | Dialogue/quest state machines, inventory/crafting/housing rules, activity scoring, save/load round trips. |
| M10 | Accessibility checks, keyboard navigation, responsive UI screenshots, audio event tests. |
| M11 | IndexedDB migrations/versioning, streaming load/unload disposal tests, GPU timing budgets, long-run memory checks. |
| M12 | Cross-browser smoke matrix, context-loss recovery, release checklist, performance/accessibility audits. |

## 8. Test hygiene

- Generated output (`dist/`, `coverage/`, `test-results/`, `playwright-report/`, traces, screenshots) is ignored by Git.
- Unit tests avoid real timers and randomness; `RenderLoop` takes an injectable scheduler and `SeededRandom` is deterministic.
- Procedural tests dispose created instances.
- Browser tests assert user-visible/status contracts and real WebGL context rather than brittle implementation details.
- Fix root causes; do not skip or weaken assertions to claim a pass.
