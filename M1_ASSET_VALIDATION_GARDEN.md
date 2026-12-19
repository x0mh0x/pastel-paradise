# M1 — Asset Validation Garden

## 1. Purpose

The M1 validation garden is a developer-facing showcase integrated into the existing Pastel Paradise browser runtime. It is **not** the final game world, a region implementation, or a claim of gameplay readiness. Its purpose is to inspect generated assets together under shared lighting, verify determinism/regeneration, surface metadata, and visually review silhouettes and material response.

The default application route now opens the garden. The original M0 Foundation Bloom remains available at `/?experience=prelude` and its `FoundationExperience` code is preserved.

## 2. Runtime integration

- `GardenExperience.tsx` creates `Game({ experience: 'garden', gardenSeed: DEFAULT_GARDEN_SEED })`.
- `Game` composes `AssetGardenWorld` with `RendererEngine` and the new `GardenCamera`.
- Rendering lifecycle, adaptive quality, telemetry, error containment, disposal, and React snapshot boundary from M0 are unchanged in principle.
- `GameStatus` now includes `experience`, `garden: GardenSnapshot | null`, and retains M0 exhibit fields for compatibility.
- `Game.regenerateGarden(seed)` asks the world to rebuild, then publishes a new immutable status snapshot.
- The M0 canvas/resize/renderer smoke test still passes against the new default garden.

## 3. Camera and interaction

`src/camera/GardenCamera.ts` is an M1 diagnostic presentation camera:

- Perspective FOV 32°, elevated three-quarter view.
- Responsive fit for narrow aspect ratios.
- Horizontal target shift keeps the diorama centered in the visible stage left of the inspector on wide screens.
- Pointer drag orbits around the garden.
- Mouse wheel zooms within safe limits.
- Double-click resets orbit/zoom.

It is intentionally separate from the M6 third-person exploration camera.

## 4. Stage and lighting

`AssetGardenWorld` builds a small floating diorama stage using the same geometry/material pipeline:

- Large rounded lavender stone base slab.
- Inset rounded mint lawn with beveled edge.
- Soft peach oval showcase court and central medallion where exhibits/flowers sit.
- World-owned stage resources/materials separate from per-generation asset services, so regenerating assets does not rebuild or invalidate the stage.

Lighting:

- Hemisphere sky `#fff4fb`, ground `#8fd4c6`, intensity `1.22`.
- Warm directional key `#fff3df`, intensity `2.45`, positioned front-left/high, casting 2048² soft shadows with a tight orthographic frustum and bias/normal bias tuned for thin petals/roofs.
- Cool directional fill `#cbdcff`, intensity `0.58`.
- Rose rim `#ffd4e8`, intensity `0.46`.
- Existing M0 renderer ACES tone mapping, sRGB output, exposure `0.94`, transparent pastel CSS atmosphere.

The result is a bright storybook pastel look with readable shadows on the lawn and soft highlights across painted wood, ceramic, petals, leaves, glass, and metal.

## 5. Garden composition

Default seed: `pastel-paradise:m1:garden-01`.

The garden places **26 generated assets** across all required categories:

| Category | Count | Placements |
| --- | --- | --- |
| Building | 4 | Rosewood Cottage, Petal & Parcel Shop, Dewglass Greenhouse, Lilac Garden Shelter |
| Tree | 3 | Blossom Pom Tree, Cloudberry Tree, Apricot Lantern Tree |
| Bush | 4 | Berry Pom Bush, Lilac Cloud Bush, Meadow Leaf Bush, Rose Pom Bush |
| Flower | 5 | Rose Dawn Daisy, Lavender Tulip, Butter Pom Dahlia, Coral Story Daisy, Cloudbell Tulip |
| Ground plant | 6 | Orchard Grass, Blossom Tree Grass, Meadow Fern, Blue Fern, Court Grass Left/Right |
| Decorative foliage | 2 | Rose Ribbon Palm, Sky Hosta |
| Material study | 1 | Material Sample Library |
| Geometry study | 1 | Geometry Study Tray |

Buildings occupy the rear/side zones with fronts angled toward the central aisle. Trees frame the back and sides; bushes and potted foliage add middle-ground depth; flowers/grass frame the foreground; material and geometry study trays sit along the front showcase court.

Each placement uses a stable `seedKey`; its generator seed is `${gardenSeed}:${seedKey}`. Changing the garden seed deterministically varies roof shapes, branches, puffs, blossoms, foliage, stems, etc., while retaining the same catalog IDs and layout.

## 6. Developer UI

The React overlay has four regions:

### 6.1 Brand/top bar

M1 eyebrow, Pastel Paradise title, developer-showcase subtitle, and glass seed console.

### 6.2 Seed console

- Editable text input (1–96 characters).
- **Regenerate** submits the entered seed.
- **Surprise me** chooses a random `garden-…` seed and regenerates.
- Empty/whitespace input is rejected with an inline error without disturbing the current garden.
- Interaction hint: drag to orbit, scroll to zoom, double-click to reset.

### 6.3 Asset inspector

**Garden snapshot card**

- Build/revision number.
- Asset count.
- Total triangles.
- Total meshes.
- Shared material key count.
- Total tracked geometry count.
- Total generation time in milliseconds.
- Active garden seed.

**Selected asset detail card**

- Category label and friendly placement name.
- Generator kind (e.g. `building.cozy-cottage`).
- Generation status badge (`ready`, `invalid`, `error`).
- Mesh count, triangle count, vertex count, material count, geometry count.
- Per-asset generation time.
- Full asset seed.
- Local bounds in meters: min, max, size.
- Validation issue list when any exist.

**Generated catalog**

- Scrollable list of all 26 assets.
- Category color dot, friendly name, category label, triangle count, status glyph.
- Clicking any row selects it and updates the detail card.

**Library card**

- Chips listing all 14 material presets.
- Chips listing six geometry study examples.

### 6.4 Renderer telemetry dock

Reuses the M0 `data-testid="renderer-status"` contract and displays:

- Renderer status/label (`WebGL 2` when running).
- Live FPS.
- Scene load triangles from `renderer.info.render` (includes shadow pass; roughly double the asset triangle total).
- Draw calls from renderer telemetry (also includes shadow-pass draws).
- Adaptive quality tier and effective pixel ratio.

The M0 browser smoke test continues to assert WebGL2, live FPS, triangle telemetry, canvas size/resize, and absence of console errors against this dock.

## 7. Metadata and validation

`GardenAssetRecord` exposes:

```ts
{
  id, label, category, generator, seed,
  meshCount, triangleCount, vertexCount,
  materialCount, geometryCount,
  bounds: { min, max, size },
  generationStatus: 'ready' | 'invalid' | 'error',
  issues,
  generationMs
}
```

Generation wraps each placement in timing/error containment. A failing generator does not crash the garden; it becomes an `error` row with its message. A generated asset that fails geometry validation becomes `invalid` with mesh-prefixed issues. In the default and alternate test seeds all 26 rows are `ready` with empty issue lists.

`GardenSnapshot` also includes totals, material preset names, geometry study labels, revision, and generation time. It is frozen before publication through `GameStatus`.

## 8. Regeneration and lifecycle

`AssetGardenWorld.regenerate(seed)`:

1. Validates trimmed seed length before touching current content.
2. Disposes every current asset instance's root link.
3. Disposes the generation's shared `DisposalRegistry` (final merged geometry) and `MaterialLibrary`.
4. Clears the assets group.
5. Creates fresh shared services.
6. Rebuilds all 26 placements with deterministic seeds.
7. Validates each instance and creates a new frozen snapshot.

The renderer, canvas, stage, lights, camera orbit, and React shell remain alive. Repeated regeneration in Playwright (custom seed, invalid input, Surprise me, resize) completes with no console/page errors and renderer still `running`.

`AssetGardenWorld.dispose()` releases the current generation plus stage geometry/materials and clears the scene. `Game.dispose()` detaches pointer controls and disposes renderer + world.

## 9. Observed default-garden metrics

From the deterministic unit benchmark (`garden-test-seed`, Node/Vitest host):

```text
26 assets
138 meshes
141,520 triangles
114 shared material keys
138 final geometries
~438–464 ms total generation
```

Default visual screenshot seed `pastel-paradise:m1:garden-01` reported `139,528` triangles / `138` meshes / `114` material keys / `138` geometries. Regenerating with `m1-validation-seed` reported `143,224` triangles, proving seeded geometry changes affect real mesh output while layout remains coherent. Generation time in headless Edge varied roughly `0.6–1.6 s` depending on viewport, CPU load, and JIT warm-up; regeneration after warm-up was about `0.9 s` in the captured run.

## 10. Screenshots

Playwright M1 browser verification captures ignored artifacts:

- `test-results/m1-garden-overview.png` — 1440×900 overview, default seed, full diorama + inspector + telemetry.
- `test-results/m1-garden-greenhouse-detail.png` — Dewglass Greenhouse selected with generator/seed/mesh/triangle/material/geometry/bounds metadata.
- `test-results/m1-garden-regenerated.png` — Build 2 after entering `m1-validation-seed`, showing changed trees/botanicals, totals, and selected asset seed/bounds.

The screenshots are intentionally kept out of Git as generated test artifacts; they are attached/referenced in the completion report.

## 11. Limitations and future work

- Synchronous regeneration blocks the main thread for roughly half a second to ~1.6 seconds in the software-rendered test environment. A future worker/streaming path can move generation off-thread.
- The garden is an intentionally static inspection diorama; wind, day/night, region lighting, and gameplay are later milestones.
- Draw-call telemetry includes shadow pass; a future profiler can report main-pass-only counts separately.
- Inspector content scrolls on short viewports; a collapsible/dockable layout can improve small-screen use later.
- No screenshot pixel-diff baseline is committed yet; M2 character visuals will justify curated visual baselines.
