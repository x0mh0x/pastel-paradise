# M0 — World Architecture

## 1. Scope

Pastel Paradise takes place on one cohesive stylized island containing six authored regions. M0 establishes the runtime boundary, coordinate/scale direction, region catalog, and production plan. It does **not** generate terrain, landmarks, collectibles, or interactive content for any region.

The only scene in M0 is `PreludeWorld`, a diagnostic lighting/exhibit stage. It proves that world content can implement `WorldRuntime` independently from the renderer.

## 2. WorldRuntime boundary

```ts
export interface WorldRuntime {
  readonly scene: THREE.Scene;
  update(frame: FrameInfo): void;
  dispose(): void;
}
```

A future `IslandWorld` will own region runtimes, streaming state, lighting, instancing, collision data, and disposal. Gameplay systems will query world services/interfaces instead of mutating Three.js objects directly. UI will observe gameplay state snapshots, not scene graphs.

## 3. World scale and coordinate direction

Provisional M1+ conventions:

- **Units:** 1 world unit = 1 meter.
- **Axes:** Y up; X east/west; Z north/south. Characters face +Z in rest pose, matching the procedural asset convention.
- **Origin:** island center near the central plaza/ridge hub; regions arranged around it with authored sightlines.
- **Terrain:** heightfield sampled from deterministic procedural functions with region masks and hand-authored landmark anchors.
- **Seeds:** island seed derives region seeds; region seed derives placement/chunk seeds. Rebuilding from the same island seed and revision reproduces the same layout.
- **Streaming:** region content groups/chunks have bounds and disposal registries; load/unload by distance and visibility. M0 does not implement streaming yet.

These are architectural contracts for future code, not runtime features shipped in M0.

## 4. The six regions

The typed catalog in `src/data/regions.ts` defines stable IDs, display names, design intent, palette anchors, and target production milestone. No terrain or region content is generated in M0.

| Region | Role | Palette anchors | Production target |
| --- | --- | --- | --- |
| **Welcome Village** | Warm storybook hamlet and onboarding hub for movement, friendship, and island life. | Peach, blush, mint | M5 (first detailed village) |
| **Blossom Meadows** | Rolling flower fields, picnic paths, breezy collecting and gardening spaces. | Blossom pink, buttercream, soft leaf green | M4+ |
| **Whispering Woods** | Layered canopy clearings, mossy paths, firefly glades, foraging mysteries. | Seafoam, lavender, firefly cream | M4+ |
| **Coral Coast** | Sun-washed tide pools and breezy harbor centered on fishing and sea stories. | Aqua, coral, warm sand | M4+ |
| **Cloudberry Peaks** | Soft alpine terraces, berry patches, and panoramic lookout points. | Cloud lilac, berry blush, snow white | M4+ |
| **Starlight Gardens** | Luminous evening sanctuary for rare blooms, wishes, and late-game discovery. | Periwinkle, orchid, starlight gold | M4+ |

### 4.1 Spatial concept

The island is envisioned as a readable ring of biomes around a central elevated hub:

```text
                    Cloudberry Peaks
                  (cool heights, berries)
                          │
     Whispering Woods ────┼──── Blossom Meadows
     (mystic canopy)      │     (open flowers)
                          │
  Coral Coast ───── Welcome Village / Hub
  (shore, harbor)         │
                          │
                   Starlight Gardens
                 (evening sanctuary)
```

This is a design diagram, not final geography. M4 will produce a terrain blockout and path-distance plan; M5 will detail Welcome Village. Each region must have distinct terrain shapes, landmarks, vegetation mixes, lighting character, ambient palette, collectible identities, and interactions while sharing one cohesive pastel art direction.

## 5. Planned world systems

### 5.1 Terrain and water

- Procedural heightfield mesh generated from region-aware noise and authored landmark shaping.
- Vertex colors and/or custom material blending for sand, grass, moss, path dirt, stone, snow, and luminous garden soil.
- Coastal shoreline and stylized water shader with gentle depth bands, foam highlights, and animated normals.
- Frustum-culled terrain tiles/chunks with adaptive LOD in later optimization milestones.
- Height/normal sampling API for character grounding and prop placement.

### 5.2 Region composition

Each region definition will provide:

- Bounds and entry paths.
- Terrain material palette and elevation profile.
- Lighting/fog/ambient tint adjustments by time or mood.
- Landmark anchors and points of interest.
- Vegetation density/mix rules and deterministic placement seeds.
- Collectible and interactable spawn rules.
- Music/ambient sound profile (audio implementation later).
- Asset generator kinds/configs required by the region.

### 5.3 Vegetation and instancing

- Trees, grass clumps, flowers, mushrooms, reeds, rocks, and ground cover are procedural assets.
- Repeated vegetation uses `THREE.InstancedMesh` or batched instancing per geometry/material family.
- Wind animation can be vertex-shader driven using world-position phase; parameters live in materials/rendering, not per-instance CPU updates.
- Placement uses deterministic scatter rules (slope, altitude, path clearance, region masks) and seeded RNG.
- LOD/impostor strategy is evaluated in M11 after real asset budgets exist.

### 5.4 Architecture and props

- Welcome Village begins with a small kit: rounded pastel cottages, roofs, chimneys, doors, windows, flower boxes, fences, lamps, signs, market stalls, benches, planters, and path pieces.
- Buildings are composed from parametric modules and remain individually parameterized for silhouette variation.
- Landmark pieces receive more detail and unique silhouette features; background village dressing shares modular pieces efficiently.

### 5.5 Interactables and collectibles

- World objects expose stable IDs, interaction anchors, state, and visual feedback through gameplay/world interfaces.
- Proximity/raycast/collision queries are mediated by gameplay systems; UI does not inspect meshes directly.
- Collectibles (shells, blossoms, berries, star drops) will have original procedural shapes and region-specific palettes.

### 5.6 Lighting and atmosphere

- Shared daylight baseline with per-region tint/temperature/exposure accents.
- Soft directional key with shadows, hemisphere ambient fill, optional region rim/fill accents.
- Starlight Gardens and firefly glades may use emissive materials and light pools while preserving performance budgets.
- Adaptive quality eventually governs shadow resolution, post effects, vegetation density, and draw distance.

M0 implements only the diagnostic `PreludeWorld` light rig. It is not a region lighting preset.

## 6. Persistence and progression boundary

Future IndexedDB persistence (M11) stores player state, quests, friendship, inventory, housing layout, outfit choices, and world progression flags. Procedural world generation is deterministic from seeds, so saves need only store seeds/revisions plus changed state rather than full mesh data. World code should expose state snapshots that are serializable without Three.js objects.

## 7. Performance budgets and ownership

Provisional targets for desktop browsers:

- 60 fps target on typical integrated/modern desktop GPU at 1080p; graceful adaptive resolution fallback.
- Region content split into disposable groups; unloading a region releases geometry/materials/instances through `DisposalRegistry`.
- Repeated vegetation/props instanced; unique hero assets reserved for landmarks, characters, and interactables.
- Shadow casters limited to gameplay-relevant/hero objects; distant detail excluded.
- Procedural asset metadata (meshes, vertices, triangles, materials, bounds) used to build budgets before optimization.
- Every runtime-created GPU resource has explicit ownership. M0's registry/asset disposal is the foundation for region and chunk ownership.

Exact numeric budgets will be set in M1/M4 after benchmark scenes exist. M0 does not invent performance claims without measurements.

## 8. World milestone plan

| Milestone | World deliverable |
| --- | --- |
| M0 | `WorldRuntime` contract, `PreludeWorld` diagnostic stage, typed six-region catalog. |
| M1 | Asset framework/toolkit hardening; validation garden for generator families. |
| M2–M3 | Character production and animation; no island terrain yet. |
| M4 | Island terrain foundation, shoreline/water direction, region masks, deterministic height/placement services, first environment generator integration. |
| M5 | Welcome Village production kit and detailed region dressing; landmark/asset validation. |
| M6 | Third-person exploration over real terrain with Rapier collision and camera rig. |
| M7 | NPC placement, dialogue/interaction anchors, schedule/presence foundations. |
| M8 | Quests, friendship, inventory, crafting/housing foundations tied to world objects. |
| M9 | Fishing, gardening, cooking, mini-games, collectibles, and island progression. |
| M10 | Polished HUD, menus, audio, atmosphere, feedback, accessibility. |
| M11 | Persistence, region streaming/optimization, adaptive quality expansion. |
| M12 | Release candidate hardening and compatibility. |

M0 stops after the foundation. No region content is implemented prematurely.
