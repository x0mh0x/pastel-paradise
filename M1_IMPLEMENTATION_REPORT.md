# M1 — Implementation Report

## 1. Executive summary

M1 implements a reusable code-first procedural 3D asset framework and validation garden for Pastel Paradise on branch `m1-procedural-asset-framework`.

- **M0 baseline:** `main` at `06b08cae1653c6f9987826675ada62c69a3fd168` (verified clean and equal to `origin/main` before branching).
- **M1 commit:** the feature commit hash and remote branch verification are recorded in the final completion response after push.
- **Blender:** not used, required, installed, or referenced by any script/dependency. All geometry is generated in TypeScript/Three.js.
- **M2 status:** not started. No protagonist or character animation is claimed complete.

The default browser route now opens the M1 Asset Validation Garden. M0's Foundation Bloom remains at `/?experience=prelude`.

## 2. Implemented generator families

### 2.1 Buildings

1. **Cozy Cottage** (`building.cozy-cottage`) — rounded painted-wood walls, stone foundation, oval fluted bell/thatch roof with vertex gradient and gold finial, arched paneled door with turned knob/step, up to four arched windows, flower boxes with modeled leaves/blossoms.
2. **Small Shop** (`building.small-shop`) — rounded butter-cream walls, closed curved gable tile roof, clipped gable infill panels, ridge roll/finials, paneled teal door, large flower-box display window, side/attic windows, seven-stripe scalloped awning, gold-framed signboard with sculpted flower emblem.
3. **Garden Greenhouse** (`building.garden-greenhouse`) — rounded pale-mint base, transparent vaulted glass roof, swept arch ribs sharing the roof profile, ridge/eave rails, gold finial, paneled door, flanking flower-box windows, side windows.
4. **Garden Shelter** (`building.garden-shelter`) — lathed ceramic platform and floor, six reusable turned posts, fluted canvas bell canopy, large gold finial, eight hanging sculpted poms.

All expose typed config, palette, dimensions/roof/window/door/decor options, seeded roof/detail variation, validation, metadata, and shared/private disposal.

### 2.2 Vegetation

1. **Stylized Tree** (`vegetation.stylized-tree`) — deterministic recursive branches + tapered sweeps; sculpted organic canopy puffs from reusable blob templates; blossom/cloud/pom styles; mint/blossom/apricot palettes; configurable height, radius, branching, puff cap, blossom density.
2. **Flowering Bush** (`vegetation.bush`) — short woody stems, layered organic puffs, berry/pom/leafy styles, four palettes, configurable radius/height/puff/stem/accent density.
3. **Garden Flower** (`vegetation.flower`) — daisy, tulip, and pom/dahlia styles with layered custom petal surfaces, curved stem sweep, attached leaves, metallic lathed center, five palettes.
4. **Ground Plant** (`vegetation.ground-plant`) — grass tufts and ruffled fern rosettes using reusable curved botanical surfaces, grass/fern/bluefern palettes.
5. **Decorative Foliage** (`vegetation.decorative-foliage`) — ceramic lathed pot with soil and arching ribbon-palm or broad ruffled hosta fronds, three palettes.

## 3. Geometry utilities implemented or expanded

### New M1 modules

- `src/utilities/noise.ts` — deterministic value noise and fractal noise.
- `src/geometry/botanical.ts` — reusable cupped/arched/ruffled leaf-petal surface generator with gradients/UVs.
- `src/geometry/organic.ts` — lobed/noise-sculpted organic blob volumes.
- `src/geometry/branching.ts` — deterministic recursive branch skeletons and tapered sweep geometry.
- `src/geometry/roofs.ts` — fluted bell roofs, closed curved gable/vault shells, clipped gable panels, ridge caps, roof profile sampling, curved sweeps from sampled points.
- `src/geometry/solids.ts` — rounded footprint solids, centered rounded slabs, arched shapes/paths/slabs/frames.
- `src/geometry/deform.ts` — vertex deformation with normals/bounds refresh.
- `src/geometry/normals.ts` — smooth unit-normal repair.
- `src/geometry/validation.ts` — finiteness/normal/UV/index/bounds validation report.
- `src/geometry/transforms.ts` — matrix composition helpers.

### Existing modules expanded

- `uv.ts` — added `normalizeUvBounds`.
- `extrude.ts` — normalized extrusion UVs and bounds.
- `geometry/index.ts` — exports all new tools.
- `procedural/MeshComposer.ts` — new material/shadow batching composer with normalized attributes and tracked final geometry.
- `procedural/validateAsset.ts` — new per-asset validation aggregation.
- `procedural/defineProceduralAsset.ts` — shared services option plus material/geometry counts in metadata; default private ownership preserved.

## 4. Material presets implemented

`src/materials/presets.ts` + `MaterialLibrary.getPreset`:

- `paintedWood`
- `naturalWood`
- `stone`
- `roofThatch`
- `roofTile`
- `roofCanvas`
- `ceramic`
- `plantSurface`
- `petal`
- `leaf`
- `glass`
- `decorativeMetal`
- `soil`
- `water` (reserved)

`src/materials/color.ts` adds linear-working-space `mixHex` and `shadeHex`. Material specs now support `depthWrite`, IOR, and reflectivity for glass control. Presets tune roughness, clearcoat, sheen, metalness, emissive, transparency, and side behavior to avoid flat plastic appearance.

## 5. Validation garden features

- Full-screen WebGL2 diorama on a floating rounded pastel stage with soft shadows.
- **26 generated assets:** 4 buildings, 3 trees, 4 bushes, 5 flowers, 6 ground plants, 2 decorative potted foliage, 1 material sample library, 1 geometry study tray.
- Drag-orbit, wheel zoom, double-click reset camera controls.
- Seed console with editable seed, Regenerate, Surprise me, and inline invalid-input feedback.
- Live inspector: garden totals/build revision/generation time; selected asset category, generator kind, seed, status, mesh/triangle/vertex/material/geometry counts, generation time, local bounds, validation issues.
- Scrollable 26-asset catalog with category color dots and status glyphs.
- Material preset and geometry study chips.
- Live renderer telemetry dock: WebGL2, FPS, scene triangles, draw calls, adaptive quality.
- Deterministic regeneration disposes previous geometry/materials and rebuilds without recreating renderer/canvas/stage.
- M0 `FoundationExperience` remains accessible via query parameter.

## 6. Asset export evaluation

Added optional `src/procedural/glbSerialization.ts` proof of concept using Three.js `GLTFExporter`/`GLTFLoader`; not on the runtime path.

- Cottage GLB: 1,528.8 KiB; 15 meshes/15 materials preserved; triangle count/bounds preserved; clearcoat=14, sheen=15, transparent=1, emissive=1, vertex colors preserved.
- Flower GLB: 601.0 KiB; 4,712 triangles and vertex colors preserved.
- Recommendation: keep deterministic regeneration as source of truth; do not ship cached GLB runtime assets in M1 because uncompressed non-indexed GLBs are much larger and add cache/versioning complexity. Revisit indexed/compressed baking only for concrete tooling/performance needs.

## 7. Files created and modified

### Modified from M0 baseline

```text
README.md
playwright.config.ts
src/app/App.tsx
src/core/Game.ts
src/geometry/extrude.ts
src/geometry/index.ts
src/geometry/uv.ts
src/materials/MaterialLibrary.ts
src/procedural/defineProceduralAsset.ts
src/procedural/index.ts
src/rendering/RendererEngine.ts
```

### New documentation

```text
M1_PROCEDURAL_GEOMETRY.md
M1_BUILDING_GENERATORS.md
M1_VEGETATION_GENERATORS.md
M1_MATERIAL_SYSTEM.md
M1_ASSET_VALIDATION_GARDEN.md
M1_ASSET_EXPORT_EVALUATION.md
M1_TESTING_REPORT.md
M1_IMPLEMENTATION_REPORT.md
```

### New source modules

```text
src/buildings/cozyCottage.ts
src/buildings/smallShop.ts
src/buildings/gardenGreenhouse.ts
src/buildings/gardenShelter.ts
src/buildings/index.ts
src/buildings/parts/architecture.ts
src/camera/GardenCamera.ts
src/garden.css
src/geometry/botanical.ts
src/geometry/branching.ts
src/geometry/deform.ts
src/geometry/normals.ts
src/geometry/organic.ts
src/geometry/roofs.ts
src/geometry/solids.ts
src/geometry/transforms.ts
src/geometry/validation.ts
src/materials/color.ts
src/materials/index.ts
src/materials/presets.ts
src/procedural/MeshComposer.ts
src/procedural/glbSerialization.ts
src/procedural/validateAsset.ts
src/procedural/exhibits/materialSamples.ts
src/procedural/exhibits/geometryStudy.ts
src/ui/GardenExperience.tsx
src/utilities/noise.ts
src/vegetation/stylizedTree.ts
src/vegetation/bush.ts
src/vegetation/flower.ts
src/vegetation/groundPlant.ts
src/vegetation/decorativeFoliage.ts
src/vegetation/index.ts
src/world/AssetGardenWorld.ts
src/world/gardenTypes.ts
```

### New tests

```text
tests/unit/assetTestUtils.ts
tests/unit/geometryM1.test.ts
tests/unit/materials.test.ts
tests/unit/buildings.test.ts
tests/unit/vegetation.test.ts
tests/unit/proceduralFrameworkM1.test.ts
tests/unit/AssetGardenWorld.test.ts
tests/unit/glbSerialization.test.ts
tests/e2e/garden.spec.ts
```

## 8. Validation results

### TypeScript

`npm run typecheck` → exit 0, no diagnostics under strict config.

### Unit tests

`npm test` → **13 test files passed, 50 tests passed** (18 retained M0 + 32 new M1).

### Production build

`npm run build` → exit 0; 74 modules transformed; CSS 23.01 kB (5.41 kB gzip); JS 899.13 kB (240.77 kB gzip). Existing Vite >500 kB chunk advisory remains non-blocking.

### Browser tests

`npm run test:e2e` → **2 passed** using installed Microsoft Edge:

- M0 foundation startup/WebGL2/telemetry/resize/no-errors smoke.
- M1 garden startup/WebGL2/inspector/26 ready assets/selection metadata/regeneration/invalid seed/Surprise me/resize/no-errors workflow.

Playwright runs one worker because parallel software-rendered WebGL pages exceeded practical timeouts in this environment. Full run ~1.1 minutes headless.

## 9. Browser rendering verification and screenshots

Automated Edge screenshots were captured at `1440×900` and visually inspected:

- `test-results/m1-garden-overview.png` — full garden, default seed `pastel-paradise:m1:garden-01`, 26 assets, 139,528 triangles, 138 meshes, 114 material keys, 138 geometries.
- `test-results/m1-garden-greenhouse-detail.png` — Dewglass Greenhouse selected; inspector shows generator kind, seed, 14 meshes, 16,024 triangles, 48,072 vertices, 14 materials/geometries, bounds and `ready` status.
- `test-results/m1-garden-regenerated.png` — Build 2 after `m1-validation-seed`; totals change to 143,224 triangles, trees/blossoms visibly vary, selected greenhouse seed/bounds update, renderer remains running.

The garden visibly renders four distinct buildings, three tree styles, bushes, flowers, grasses/ferns, potted foliage, twelve real material swatches, and six geometry studies. Pastel lighting, soft shadows, glass, petals, ceramic, wood, metal, and foliage read clearly. No uncaught browser errors occurred.

Screenshots are generated artifacts under ignored `test-results/` and are attached/referenced in the completion response rather than committed.

## 10. Performance observations

Host Node/Vitest benchmark (`garden-test-seed`):

```text
26 assets • 138 meshes • 141,520 triangles • 114 material keys • 138 geometries
total generation ~438–464 ms
```

Per-asset generation at warm host speed ranged from ~1.5 ms for a grass tuft to ~145 ms for the first cottage build (JIT/library warm-up); most vegetation assets were 1–19 ms and buildings ~11–145 ms.

Headless Edge:

- 1280×720 initial runs observed ~46–60 fps at High `1×`.
- 1440×900 software rendering observed ~22–34 fps; adaptive quality stepped down to Low `0.85×` or Medium `1×` depending on run load, demonstrating the M0 governor under load.
- Renderer scene-load telemetry ~287k–295k triangles / 282 draw calls includes shadow-pass rendering, versus 139k–143k asset triangles and 138 main material batches.
- Garden total generation in browser ranged ~0.6–1.6 s depending on viewport/CPU/JIT; regeneration with warm JIT ~0.9 s.

These are headless software-rendered observations, not final hardware benchmarks.

## 11. Known limitations

- Validation garden is a static developer diorama; not final world/region content or gameplay.
- Regeneration is synchronous and briefly blocks the main thread.
- No LODs, impostors, wind shaders, or runtime instanced vegetation scatter yet.
- Materials are all physical materials in M1; future optimization should add cheaper material tiers for crowds/distant vegetation.
- Glass uses transparent/clearcoat approximation rather than screen-space refraction/transmission.
- Merged batches are non-indexed/uncompressed, which is acceptable for current runtime but makes raw GLB exports large.
- Cached GLB runtime delivery is deferred; only optional export/import POC exists.
- No procedural texture/normal maps yet; surface richness comes from geometry, vertex color, and PBR tuning.
- No character/protagonist generation, rigging, or animation in M1.
- No CI workflow or committed visual-diff baseline yet.
- Renderer draw-call/triangle telemetry includes shadow pass; UI labels it “Scene load” rather than main-pass-only.
- Some narrow/short viewports require scrolling the inspector or collapsing it below 820 px width.

## 12. Recommendation and stop point

M1 meets its completion criteria and is ready for review. Merge into `main` only after user approval. The next milestone is **M2 — Premium Protagonist Modeling**, which must wait for explicit approval and must build the protagonist with purpose-built procedural geometry using this framework; primitive assemblies will not be accepted as finished hero art.

No M2 work has been started.
