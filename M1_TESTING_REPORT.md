# M1 — Testing Report

## 1. Summary

M1 adds comprehensive Vitest coverage for geometry, materials, building generators, vegetation generators, composition/ownership, validation-garden composition, and GLB round-trip evaluation, plus a Playwright browser workflow for the validation garden.

Final status:

| Gate | Command | Result |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` | Pass — exit 0, no diagnostics |
| Unit tests | `npm test` | **13 files, 50 tests passed** |
| Production build | `npm run build` | Pass — 74 modules transformed, non-blocking chunk-size advisory |
| Browser tests | `npm run test:e2e` | **2 Playwright Edge tests passed** (M0 foundation smoke + M1 garden workflow) |
| Combined local gate | `npm run validate` | Pass (typecheck + unit + build) |

All tests use the existing installed dependencies; no test framework or browser download was added.

## 2. Unit suite inventory

### 2.1 Retained M0 tests

| File | Tests | Coverage |
| --- | --- | --- |
| `SeededRandom.test.ts` | 5 | Determinism, divergence, ranges, integer/chance/pick, forks, invalid inputs. |
| `geometry.test.ts` | 5 | Original builder, parametric, sweep, lathe/extrude, gradients/welding. |
| `AdaptiveQualityController.test.ts` | 2 | Tier degradation/recovery hysteresis, cooldown, DPR caps. |
| `RenderLoop.test.ts` | 2 | Frame timing, clamping, stop/cancel, idempotence. |
| `DisposalRegistry.test.ts` | 1 | Idempotent disposal, callbacks, post-dispose tracking error. |
| `ProceduralAsset.test.ts` | 3 | M0 exhibit determinism/metadata/bounds, invalid config, registry behavior. |

All M0 tests still pass without weakening assertions.

### 2.2 New M1 tests

| File | Tests | Coverage |
| --- | --- | --- |
| `geometryM1.test.ts` | 9 | Value/fractal noise determinism/range; deformation/normal repair; organic blob validity; botanical surface gradients/ruffles; branching determinism/counts/sweeps; lathe/sweep UVs; rounded footprints/slabs/arched frames; curved gable roof/panel/profile/ridge; UV normalization and invalid geometry reporting. |
| `materials.test.ts` | 3 | All required presets; PBR values; glass/petal/leaf/metal behavior; preset caching/override/naming/keys/disposal; direct material creation and color utilities. |
| `buildings.test.ts` | 5 | All four generators: same-seed digest determinism, alternate-seed geometry variation, metadata, bounds, validation, geometry/material batch counts, overrides, invalid configurations. |
| `vegetation.test.ts` | 6 | All five generators: determinism, seed variation, bounds, metadata, validation, multiple styles/palettes, invalid configurations. |
| `proceduralFrameworkM1.test.ts` | 4 | MeshComposer merges by material/shadow flags without mutating templates; registry tracks final geometry; shared services are not prematurely disposed; standalone assets still own/dispose private services. |
| `AssetGardenWorld.test.ts` | 3 | 26-asset composition, all categories/statuses/metadata, totals/reuse, deterministic independent worlds, regeneration/resource disposal/revision/invalid seed safety/disposed-world guard. |
| `glbSerialization.test.ts` | 2 | Binary GLB header, cottage geometry/material/bounds round-trip with PBR extension counts, flower vertex-color/triangle round-trip. |

Total: **18 retained M0 tests + 32 new M1 tests = 50 tests across 13 files**.

## 3. What the unit tests prove

### 3.1 Determinism and variation

- RNG produces reproducible sequences/forks.
- Same generator config + seed produces identical merged geometry digests for every building and vegetation generator.
- Different seed produces a different geometry digest for every generator family.
- Independent `AssetGardenWorld` instances with the same seed produce identical counts, bounds sizes, and per-asset metrics.
- Regenerating a world with a new seed changes asset seeds and real geometry metrics (vertex/triangle counts or bounds) for at least some assets.

### 3.2 Configuration validation

Invalid width/depth/height/roof/door/window/petal/branch/rib/post/frond counts throw `RangeError` before producing broken assets. Empty/oversized garden seeds are rejected; invalid regeneration leaves the current snapshot intact.

### 3.3 Geometry health

Every default production asset and every style variant exercised in unit tests passes `validateAssetInstance`, which checks per mesh:

- Position attribute exists and all values finite.
- Normals exist, finite, and unit length within tolerance.
- UVs exist, finite, and within normalized `[0,1]` range (small tolerance).
- Indices integer/in-bounds where indexed.
- Triangle count and vertex count non-zero.
- Bounds finite and non-inverted.

### 3.4 Bounds and metadata

Buildings/vegetation have positive, finite bounds and expected base placement. Metadata kind, mesh/material/geometry counts, vertices, triangles, seed, revision, and tags are populated. Validation-garden records expose local bounds min/max/size in meters.

### 3.5 Disposal and reuse

- Private asset creation owns a registry/material library; `dispose()` triggers both exactly once.
- Shared-service creation does not dispose world-owned services when an asset root is removed.
- World regeneration disposes the prior generation's registry/material library before rebuilding.
- World disposal is idempotent and prevents further regeneration.
- MeshComposer merges repeated parts by material into one mesh/geometry, preserves source template immutability, separates different shadow configurations, and tracks final merged geometry.
- Garden snapshot shared material key count is lower than the sum of per-asset material counts, proving cross-asset material reuse.

### 3.6 Material configuration

Presets carry intended roughness/clearcoat/metalness/sheen/side/transparency/depth-write settings. Preset overrides do not mutate the shared preset object. Glass/petal/leaf/metal distinctions are asserted directly.

## 4. GLB evaluation results

`glbSerialization.test.ts` produced:

- Cottage: **1,528.8 KiB**, 15 meshes, 15 materials, clearcoat 14, sheen 15, transparent 1, emissive 1; triangle count and bounds preserved.
- Flower: **601.0 KiB**, 4,712 triangles preserved; vertex-colored petal/leaf meshes preserved.

Details and recommendation are in [M1_ASSET_EXPORT_EVALUATION.md](M1_ASSET_EXPORT_EVALUATION.md).

## 5. Playwright browser tests

Configuration: installed Microsoft Edge channel, production preview server, one worker, 60-second test timeout. Serial execution is intentional because two simultaneous software-rendered WebGL pages slowed both tests past practical timeouts in this environment.

### 5.1 Retained M0 foundation smoke

`tests/e2e/foundation.spec.ts` passes against the new default garden:

- Runtime reaches `running`.
- Renderer shows `WebGL 2`.
- Positive FPS and triangle telemetry appear.
- Canvas is visible with a WebGL2 context and positive drawing-buffer size.
- Viewport resize updates canvas CSS bounds to `1024×640`.
- No console errors or uncaught page errors.

### 5.2 New M1 garden workflow

`tests/e2e/garden.spec.ts` runs at `1440×900` and verifies:

1. Successful startup and `running` phase.
2. WebGL2 renderer and positive live FPS/triangle telemetry.
3. Garden inspector visible; asset count `26`; all 26 rows `data-status="ready"`.
4. Canvas WebGL2 context and drawing-buffer dimensions.
5. Screenshot capture of the default overview.
6. Selecting `Dewglass Greenhouse` updates detail card with generator kind, metadata fields, bounds, and `ready` status.
7. Screenshot capture of selected-asset detail.
8. Entering `m1-validation-seed` and clicking **Regenerate** updates active seed, increments build revision to 2, updates selected asset seed to `m1-validation-seed:garden-greenhouse`, keeps 26 ready assets, keeps renderer running/updating, and captures regenerated screenshot.
9. Whitespace-only seed is rejected with inline error and does not alter current seed/revision.
10. **Surprise me** increments revision to 3 with a `garden-…` seed.
11. Resize to `1180×760` updates canvas bounds exactly and renderer remains running.
12. No console errors or uncaught page errors across repeated regeneration.

Result: **2 passed** in approximately 1.1 minutes total on headless Edge software rendering.

## 6. Production build

Observed final build:

```text
vite v8.4.4 building client environment for production...
✓ 74 modules transformed.
dist/index.html                         0.70 kB │ gzip:   0.42 kB
dist/assets/index-*.css                23.01 kB │ gzip:   5.41 kB
dist/assets/index-*.js                899.13 kB │ gzip: 240.77 kB
✓ built
```

Vite's >500 kB chunk advisory remains non-blocking. M1 adds approximately 122 kB minified / 33 kB gzip versus M0, covering the geometry toolkit, four building generators, five vegetation generators, material presets, garden world, UI, and validation code. No dependency was added.

## 7. Performance observations

Measured on the local host (Node 26) and headless Edge software renderer:

- **Garden generation (Node/Vitest):** 26 assets, 138 meshes, 141,520 triangles, 114 material keys, 138 geometries in **~438–464 ms** across runs.
- **Default garden screenshot seed:** 139,528 triangles, 138 meshes, 114 material keys, 138 geometries.
- **Alternate seed `m1-validation-seed`:** 143,224 triangles after regeneration, demonstrating real variation.
- **Headless Edge:** 1280×720 observed 46–60 fps at High `1×` during initial runs; 1440×900 software rendering observed 22–34 fps and adaptive quality stepped down to Low `0.85×` or Medium `1×` depending on run load.
- **Renderer telemetry at 1440×900:** ~287,472–294,864 rendered triangles and 282 draw calls including shadow pass, versus 139k–143k asset triangles. Main-pass mesh batches are 138.
- **GLB sizes:** cottage 1,528.8 KiB, flower 601.0 KiB uncompressed/non-indexed.

These are development observations on a software-rendered headless browser, not final hardware benchmarks. They show adaptive quality, material sharing, and batching working as intended.

## 8. Test hygiene

- Generated screenshots/traces/reports live under ignored `test-results/`.
- `M1_GARDEN_TABLE=1` optionally prints a per-asset metrics table during the world test; default runs stay concise.
- Tests dispose generated assets/worlds or rely on explicit registry cleanup.
- No test uses real randomness for asset generation; only the UI's Surprise seed choice is random and is asserted by pattern/revision.
- No Blender or external modeling tool is invoked anywhere in the test pipeline.
