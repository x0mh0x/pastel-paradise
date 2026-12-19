# M0 — Procedural 3D Asset Pipeline

## 1. Production mandate

Pastel Paradise uses a **code-first procedural 3D pipeline**. Blender and other mandatory desktop modeling applications are excluded. Characters, architecture, vegetation, furniture, decorative props, and effects will be generated from deterministic TypeScript using Three.js geometry and materials.

Procedural does not mean primitive assembly. Final art must use purpose-built silhouettes, layered forms, curved surfaces, custom profiles, material variation, and authored proportions. Built-in primitives may serve collision proxies, hidden structural pieces, or technical diagnostics, but not substitute for finished artistic models.

M0 implements the framework and one diagnostic exhibit. It does not claim production asset readiness.

## 2. Asset contract

`src/procedural/defineProceduralAsset.ts` defines the core API:

```ts
interface ProceduralBuildContext {
  readonly random: RandomSource;
  readonly materials: MaterialLibrary;
  readonly resources: DisposalRegistry;
}

interface ProceduralAsset<TConfig extends object> {
  readonly kind: string;
  readonly displayName: string;
  readonly revision: number;
  readonly tags: readonly string[];
  readonly defaultConfig: Readonly<TConfig>;
  create(overrides?: Partial<TConfig>, options?: { seed?: string }): ProceduralAssetInstance;
}
```

`defineProceduralAsset({ kind, displayName, revision, tags, defaultConfig, build })` returns a reusable generator. Calling `create()`:

1. Merges typed overrides with frozen defaults.
2. Derives a deterministic seed (`kind@revision` by default or caller supplied).
3. Creates an isolated `SeededRandom`, `MaterialLibrary`, and `DisposalRegistry`.
4. Runs the pure builder and updates matrices.
5. Computes metadata: stable id, kind, display name, seed, revision, tags, mesh count, vertex count, and triangle count.
6. Computes precise world-space bounds.
7. Returns `{ root, bounds, metadata, dispose() }`.

If the builder throws, partial resources are disposed before rethrowing. `dispose()` is idempotent and releases tracked geometry, generated materials, and the root's parent link.

`ProceduralAssetRegistry` maps stable kind strings to generators so world/data modules can request assets without importing concrete builders. Duplicate registration and missing lookups throw descriptive errors.

## 3. Determinism

`src/utilities/SeededRandom.ts` implements a `RandomSource` backed by Mulberry32:

- Accepts numeric seeds or strings hashed to uint32.
- Provides `next()`, `range()`, `integer()`, `chance()`, `pick()`, and `fork(label)`.
- Child streams are reproducible and do not consume the parent stream.
- Invalid ranges, empty picks, and non-finite seeds throw.

Rules for generators:

- Never use `Math.random()` or time-based seeds.
- Derive stable seed strings from asset kind, revision, and placement identity.
- Consume randomness in deterministic order.
- Include generator revision in default seeds so intentional geometry changes are traceable.

## 4. Material generation

`src/materials/MaterialLibrary.ts` and `palette.ts` provide:

- Named palette anchors shared across generators.
- `createPastelMaterial(spec)` for configured physical materials.
- Keyed caching within one asset instance so repeated parts share a material.
- Automatic disposal with the owning instance.

Material specs support roughness, metalness, clearcoat, sheen, emissive, vertex colors, side, transparency, opacity, and flat shading. Vertex colors let one material carry base-to-tip gradients across petals, leaves, cloth panels, roof tiles, or terrain bands.

## 5. Geometry toolkit status

The toolkit lives in `src/geometry/` and is exported from its barrel module. It provides reusable building blocks rather than one-off geometry for the exhibit.

| Required capability | M0 implementation | Status / use |
| --- | --- | --- |
| A. Custom `BufferGeometry` generation | `BufferGeometryBuilder` accumulates positions, normals, UVs, colors, indices; validates attribute completeness; computes missing normals and bounds. | Implemented and unit tested. |
| B. Extruded shapes | `createExtrudedGeometry` wraps `ExtrudeGeometry` with rounded bevel defaults. | Implemented and unit tested. |
| C. Parametric surfaces | `createParametricSurfaceGeometry` samples `position(u,v)` grids with optional color and custom UV callbacks, generated normals, and winding control. | Implemented, unit tested, used for every petal and leaf. |
| D. Curved meshes | Parametric cupped petals plus `CatmullRomCurve3` sweep tests; `createSweepGeometry` follows Frenet frames. | Implemented and unit tested. |
| E. Lathe geometry | `createLatheGeometry(profile, options)` revolves `[radius, height]` profiles around Y and computes bounds. | Implemented, unit tested, used for pedestal and pearl core. |
| F. Swept geometry | `createSweepGeometry` supports constant radius or `radius(t, angle)` profiles along any `Curve<Vector3>`, including closed curves. | Implemented and unit tested; ready for stems, vines, trims, handles. |
| G. Rounded and organic forms | `createRoundedShape(width, height, exponent, segments)` produces superellipse/squircle outlines; lathe profiles and rounded bevel defaults create soft solids. | Implemented and unit tested. |
| H. Custom UV generation | Parametric surfaces emit normalized or callback-defined UVs; `applyPlanarUv` projects XY bounds; sweep emits length/circumference UVs. | Implemented and unit tested. |
| I. Vertex colors | Parametric color callback; `applyVerticalGradient` bakes multi-stop linear-space gradients along X/Y/Z. | Implemented, unit tested, used for petals, pearl, pedestal. |
| J. Custom material generation | Palette + `createPastelMaterial` + `MaterialLibrary`. | Implemented and used. |
| K. Reusable procedural models | `defineProceduralAsset`, registry, typed configs, overrides, metadata, deterministic seeds. | Implemented and unit tested. |
| L. Geometry optimization | `optimizeGeometry` welds coincident vertices with configurable tolerance and rebuilds bounds; generators share geometry across repeated meshes. | Foundational utility implemented; per-family LOD/decimation strategy follows M1+. |
| M. Asset serialization where useful | Contract metadata is serialization-ready. Optional generated cache folder and ignore policy exist. | Planned for M1: deterministic JSON descriptors and/or generated GLB snapshots via repository tooling only. |

### 5.1 `BufferGeometryBuilder`

The builder is the shared low-level assembler. It throws if no vertices exist, or if only some vertices define normals, UVs, or colors. If normals are absent it computes them; bounds are always computed. Index type is chosen by Three.js `setIndex`.

### 5.2 Parametric surfaces

Grid orientation is `(u, v)` with `uSegments × vSegments × 2` triangles. Default UVs are normalized grid coordinates. Winding can be flipped for inward-facing or mirrored surfaces. The M0 petals use `u` along radial length and `v` across width with a cupped cross-section.

### 5.3 Sweep geometry

The sweep samples Frenet normals/binormals, builds rings with duplicate seam vertices for UV continuity, and uses outward winding. It is intended for curved tubes/ribbons such as stems, vines, macramé, lamp arms, and braided trim. Caps and non-circular profiles are future extensions.

### 5.4 Lathe and extrusion

Lathe profiles must have at least two finite points and non-negative radii. Extrusion requires positive depth and applies soft bevels by default for chunky toy-like forms. `createRoundedShape` supports squircle silhouettes for cushions, signs, mirrors, tiles, and decorative plaques.

## 6. Diagnostic exhibit — Foundation Bloom

`src/procedural/exhibits/foundationBloom.ts` is tagged `diagnostic`, `m0`, `renderer-prelude`, and `procedural`. It is an original calibration object, not a protagonist, NPC, building, or final world prop.

The generator exposes `FoundationBloomConfig`:

```ts
interface FoundationBloomConfig {
  outerPetals: number;
  innerPetals: number;
  leafCount: number;
  outerLength: number;
  innerLength: number;
  leafLength: number;
  outerWidth: number;
  innerWidth: number;
  leafWidth: number;
  bloomHeight: number;
}
```

Construction:

- Four mint leaves, ten rose outer petals, and eight lavender inner petals.
- Each petal/leaf is a custom parametric surface with cupped cross-section, tapered envelope, tip lift, custom vertex-color gradient, and deterministic per-instance jitter in scale, yaw, and height.
- Petal/leaf geometries are generated once per instance and shared by meshes in that ring.
- A lathe-profiled pearl core uses a baked butter/gold gradient and glossy physical material.
- A lathe-profiled tiered pedestal uses a baked periwinkle-to-peach gradient.
- Result: 24 meshes, 11,904 triangles in the default configuration, with precise bounds and full disposal ownership.

The asset demonstrates deterministic variation, multi-material composition, shadows, vertex color, parametric curvature, lathe solids, metadata, and disposal in one real rendering path.

## 7. Planned generator families

M1 will formalize generator contracts and conventions for the following families. Example parameters are architectural targets, not implemented APIs yet.

| Family | Planned generators | Example configurable parameters |
| --- | --- | --- |
| Buildings | Cottage, roofs, doors, windows, balconies, trim | width, depth, wall height, roof shape/pitch/color, wall material, window count/style, door style, decorative motifs, seed |
| Furniture | Tables, chairs, benches, beds, shelves, counters | dimensions, cushion shape, wood/paint material, upholstery pattern, ornament level |
| Vegetation | Trees, bushes, flowers, grass clumps, vines | species, height, canopy layers, lean, blossom density, color variants, wind metadata, LOD |
| Rocks and terrain decor | Boulders, pebbles, ledges, cliffs | silhouette seed, flattening, noise octaves, moss coverage, strata bands |
| Landscape props | Paths, bridges, fences, lamps, signs, mailboxes | spline/path width, rail style, span, post spacing, lamp glow, material variants |
| Decorative props | Shells, picnic sets, pots, banners, market stalls | silhouette parameters, palette variant, scale, optional details |
| Characters | Protagonist and NPC modules | see [M0_CHARACTER_SYSTEM_DESIGN.md](M0_CHARACTER_SYSTEM_DESIGN.md) |

Each generator must expose typed defaults and overrides, register a stable kind, use deterministic seeds, report metadata, and dispose cleanly.

## 8. Serialization and runtime caching plan

Serialization is useful when generation cost is noticeable or deterministic geometry is reused across sessions. The M1 design direction:

1. Keep TypeScript generator definitions as source of truth.
2. Build deterministic geometry and capture config/seed/revision metadata.
3. Optionally serialize to compact GLB or project-specific binary/JSON caches through Node-based project scripts.
4. Validate checksum/revision on load; regenerate on mismatch.
5. Write outputs only to ignored generated folders or publish curated, license-clean runtime files intentionally.

No serialization format is claimed complete in M0. Three.js `GLTFLoader` is already available through the `three` package for the future loading side; a writer/exporter utility will be added only when a concrete asset family needs it.

## 9. Quality safeguards for procedural art

- **Silhouette first:** every asset should be recognizable in flat silhouette before surface detail.
- **Purpose-built geometry:** avoid final models made by stacking obvious boxes, spheres, and cylinders.
- **Layered construction:** separate primary form, secondary forms, trims, and accents.
- **Coherent scale:** establish meters as world units and a shared proportion guide in M1.
- **Palette discipline:** use named anchors and material variants; reserve high saturation and emissive for focal points.
- **Art-directable seeds:** seeds create controlled variation inside validated ranges, not uncontrolled chaos.
- **Performance awareness:** share geometry/materials, keep triangle budgets per asset family, instance repeated vegetation, and compute LOD/culling metadata where useful.
- **No placeholder claims:** diagnostic/technical meshes remain clearly labeled until replaced by production-quality generators.

## 10. M1 entry recommendation

With explicit approval, begin M1 by hardening this toolkit into the production asset framework:

1. Add deterministic noise/spline utilities and geometry composition helpers (merge/transform/normalize).
2. Implement the first production generator families (rounded cottage shell, roof, window, door, stylized tree, flower, lamp, fence) with typed configs and unit tests.
3. Add a Node-compatible generation/serialization smoke path and GLB export evaluation.
4. Add performance metadata (triangle/material budgets) and optional generated-cache workflow.
5. Render a multi-asset validation garden in a diagnostic world, still without claiming final island content.

M1 must not begin until the user explicitly approves it.
