# M1 — GLB Asset Export Evaluation

## 1. Question

Should Pastel Paradise support GLB serialization of procedural assets in M1, and if so should the game load cached GLB exports instead of regenerating from TypeScript?

## 2. Investigation scope

Three.js `0.187.0` includes:

- `three/addons/exporters/GLTFExporter.js`
- `three/addons/loaders/GLTFLoader.js`

Both are already part of the installed `three` package; no new dependency was added. The exporter was evaluated for:

- Binary GLB output.
- Geometry/attribute preservation.
- Material/PBR extension preservation.
- File size relative to runtime procedural generation.
- Re-import validity through `GLTFLoader`.
- Compatibility with the deterministic procedural architecture.

## 3. Proof of concept

An optional, non-runtime-wired module was added:

`src/procedural/glbSerialization.ts`

```ts
exportObjectToGlb(root: Object3D): Promise<ArrayBuffer>
importGlbAsGroup(data: ArrayBuffer): Promise<Group>
```

Implementation notes:

- Uses `GLTFExporter.parseAsync(root, { binary: true, onlyVisible: true, trs: false })`.
- Requires the returned value to be an `ArrayBuffer` with `glTF` binary header.
- Uses `GLTFLoader.parseAsync(data, '')` for embedded-buffer re-import without network fetches.
- Not imported by the browser runtime path; production gameplay continues to regenerate from TypeScript. The helper exists only for evaluation/tooling and is covered by tests.

### 3.1 Node test environment

`GLTFExporter` expects a browser `FileReader` for binary assembly. Node 26 provides `Blob`/`ArrayBuffer` but not `FileReader`, so the unit test supplies a tiny `FileReader` polyfill that calls `Blob.arrayBuffer()` and invokes `onloadend`. In a real browser this polyfill is unnecessary.

## 4. Measured results

Tests: `tests/unit/glbSerialization.test.ts` (2 passing tests).

### 4.1 Cozy Cottage round-trip

Input: default `cozyCottageAsset.create({}, { seed: 'glb-cottage-proof' })`.

| Metric | Result |
| --- | --- |
| GLB size | **1,528.8 KiB** (~1.49 MiB) |
| Meshes after import | 15 — matches procedural metadata |
| Materials after import | 15 — matches procedural metadata |
| Triangles after import | Matches procedural metadata exactly |
| Bounds | Min/max X/Y/Z preserved within `1e-3` in test assertions |
| Vertex-colored meshes | Present after import (`COLOR_0` preserved) |
| Clearcoat materials | 14 of 15 preserved as physical materials with clearcoat |
| Sheen materials | 15 preserved |
| Transparent materials | 1 (glass) preserved with alpha transparency |
| Emissive materials | 1 preserved |

### 4.2 Garden Flower round-trip

Input: default `flowerAsset.create({}, { seed: 'glb-flower-proof' })`.

| Metric | Result |
| --- | --- |
| GLB size | **601.0 KiB** |
| Triangles after import | **4,712** — matches procedural metadata exactly |
| Vertex-colored meshes | Present (petals and leaves preserve gradients) |

### 4.3 Reliability observations

- GLTFExporter/GLTFLoader round-tripped all tested geometry and materials without throwing.
- PBR physical properties used by M1 survived the round trip, including clearcoat, sheen, transparency, emissive, metallic/roughness, vertex colors, and double-sidedness where applicable.
- Export/import is deterministic enough for validation, but GLB is not needed to reconstruct assets because the TypeScript generator + seed already reproduces them.
- Very small assets still serialize material JSON and buffer views; the flower's 4,712 triangles produce a 601 KiB file because geometry is non-indexed, float32, and uncompressed.

## 5. File-size analysis

The current GLB sizes are much larger than ideal runtime caches because:

1. `MeshComposer` emits **non-indexed** merged geometry to combine Extrude/Lathe/Parametric/Sweep outputs reliably. Every triangle stores three full vertices instead of shared indices.
2. Positions, normals, UVs, and vertex colors are stored as float32 arrays.
3. No Draco, Meshopt, quantization, or gzip/brotli pass is applied.
4. Each material batch is a separate mesh/primitive with its own material entry.
5. PBR extension metadata and names add JSON overhead.

By comparison, procedural regeneration of the **entire 26-asset validation garden** takes roughly 0.44–0.46 seconds on the Node/Vitest host and produces no downloaded/cached binary payload. Individual cached GLBs for a full garden would total many megabytes.

## 6. Deterministic regeneration vs cached export

| Criterion | Procedural regeneration | Cached GLB |
| --- | --- | --- |
| Source of truth | TypeScript generators + config + seed | Generated binary derivative |
| Runtime download | None | Multi-MB transfer if served |
| Memory/disk cache | No generated artifacts required | Requires cache storage/versioning |
| Variation/regeneration | Immediate via seed/config | Requires re-export per variation |
| Materials | Exact live Three.js material objects | Reconstructed/imported; extension dependent |
| Disposal | Explicit registry per generation | Loader owns imported resources |
| Determinism | Exact digest for same seed/config | Depends on exporter float output/version |
| CPU cost | ~0.44 s for entire garden on host | Parse + GPU upload cost |
| Portability | Project code only | GLB standard, useful for external tools |

## 7. Recommendation

**Do not adopt cached GLB files as the runtime asset-delivery mechanism in M1.**

- Keep deterministic TypeScript generators as the single source of truth.
- Keep runtime regeneration for the garden and future world streaming until real profiling shows a generation hotspot that justifies caching.
- Retain the minimal `glbSerialization.ts` proof of concept as an optional tooling/export utility, not as a gameplay dependency.
- Revisit export in a later milestone only for concrete use cases such as:
  - Developer asset previews or documentation.
  - External tool interoperability.
  - Offline baking with indexed geometry, quantization/compression, and cache invalidation by generator revision/seed.

## 8. Deferred work

- Indexed/optimized export pipeline to reduce GLB size.
- Draco/Meshopt/quantization evaluation.
- Generator revision/seed/checksum manifest for exported files.
- Export of an entire region or multi-asset scene hierarchy with placement metadata.
- Worker/offline bake command and generated-cache loading policy.
- Broader material-extension compatibility audit across every preset and browser.
- Deterministic GLB byte-for-byte comparison across Three.js versions.

## 9. Conclusion

GLB export/import is technically reliable for M1 assets and preserves the visual data needed by the procedural system. It is not yet efficient enough to replace regeneration, and adopting it as a runtime requirement would add cache complexity without a measured need. The proof of concept is therefore documented and tested but deliberately kept off the production runtime path.
