# M1 — Material System

## 1. Goals

The M1 material system gives every procedural family a coherent pastel response to light without hard-coding ad-hoc materials in each generator. It extends the M0 palette and physical-material factory with named appearance presets, semantic caching, color utilities, glass behavior, and validation-garden swatches.

All materials are `THREE.MeshPhysicalMaterial` instances generated at runtime. No texture downloads, Blender materials, or external asset packs are involved.

## 2. API

### 2.1 Material specs

`PastelMaterialSpec` supports:

- Base color, roughness, metalness.
- Clearcoat and clearcoat roughness.
- Sheen, sheen color, sheen roughness.
- Emissive color/intensity.
- Vertex colors.
- Side, transparency, opacity, depth write.
- IOR and reflectivity.
- Flat shading and debug name.

`createPastelMaterial(spec)` converts a spec into a physical material with sensible defaults.

### 2.2 Cached libraries

`MaterialLibrary` provides:

```ts
library.get(key, spec);
library.getPreset(key, presetName, overrides);
library.has(key);
library.keys();
library.size;
library.dispose();
```

Materials are cached by semantic key within a library. Calling `getPreset('wall:rose', 'paintedWood', { color: '#ffd0dd' })` twice returns the same material; changing the key returns a separate material even with the same preset. `dispose()` releases every material once and clears the library.

### 2.3 Shared ownership

`defineProceduralAsset.create(overrides, { materials, resources, seed })` now accepts optional world-owned material/resource services:

- **Standalone mode (default):** each asset creates private services and disposes them with the instance (M0 behavior preserved).
- **Shared mode:** the validation garden supplies one `MaterialLibrary` and one `DisposalRegistry` for a generation. Asset instances do not dispose shared services. Regeneration disposes the old generation's registry and library before creating new ones.

This reduces duplicate material instances across 26 assets while keeping deterministic teardown explicit.

## 3. Production presets

Source: `src/materials/presets.ts`

| Preset | Default color | Tuning summary | Typical use |
| --- | --- | --- | --- |
| `paintedWood` | `#f7e7d4` | Roughness `0.48`, clearcoat `0.24`, light sheen | Building walls, trim, frames, doors, planters, signboards |
| `naturalWood` | `#b98361` | Roughness `0.64`, clearcoat `0.08`, warm sheen | Tree/bush stems, natural handles/furniture |
| `stone` | `#d7d4e8` | Roughness `0.82`, minimal clearcoat | Foundations, steps, garden base, sample swatch |
| `roofThatch` | `#f2a7b9` | Roughness `0.78`, soft warm sheen | Fluted cottage bell roof |
| `roofTile` | `#f5a98f` | Roughness `0.44`, clearcoat `0.26`, sheen | Shop curved gable/ridge trim, geometry roof study |
| `roofCanvas` | `#d6b9ff` | Roughness `0.7`, soft cloth sheen | Shelter canopy, striped shop awning |
| `ceramic` | `#f4d7df` | Roughness `0.28`, clearcoat `0.62` | Shelter platform, pots, sample coasters, geometry spindle |
| `plantSurface` | `#6bbf9a` | Roughness `0.56`, light clearcoat/sheen | Flower stems and soft plant tissue |
| `petal` | `#ffffff` | Roughness `0.4`, clearcoat `0.22`, sheen `0.58`, double-sided | Flower petals, pom blossoms, sign emblem |
| `leaf` | `#ffffff` | Roughness `0.5`, clearcoat `0.16`, sheen `0.32`, double-sided | Tree/bush canopies, leaves, fronds, grass |
| `glass` | `#b8ecff` | Roughness `0.08`, clearcoat `1`, opacity `0.34`, transparent, depth-write off, double-sided, cool emissive tint | Greenhouse vault, windows, material dome |
| `decorativeMetal` | `#f2c96d` | Metalness `0.72`, roughness `0.26`, clearcoat `0.38`, warm sheen | Finials, knobs, emblems, geometry sweep |
| `soil` | `#8f6d68` | Roughness `0.9`, minimal sheen | Flower boxes and potted-plant soil |
| `water` | `#8dddf2` | Low roughness, clearcoat, transparent, IOR `1.33` | Reserved for M4 water experiments |

`MATERIAL_PRESET_NAMES` exposes the complete sorted preset list to tooling/UI.

## 4. Art-direction tuning

### 4.1 Soft highlights, not flat plastic

- Painted surfaces combine moderate roughness with restrained clearcoat so rounded bevels catch soft specular bands.
- Roofs vary response: matte fibrous thatch, semi-gloss tile, and cloth-like canvas.
- Stone stays rough and diffuse; ceramic uses stronger clearcoat for glazed shine.
- Metal accents are reserved for small focal details (finials, knobs, emblems, centers, decorative sweep) so they read as jewelry rather than making the world metallic.

### 4.2 Organic material separation

- Canopy/leaf materials use sheen with lighter sheen colors to suggest soft light scattering at grazing angles.
- Petals use higher sheen and clearcoat than leaves for a silkier floral highlight.
- Trunks use natural wood with warm sheen, distinct from green foliage.
- Vertex colors carry shadow → mid → highlight gradients per puff/leaf/petal, so a single material can produce rich tonal variation.

### 4.3 Glass

Glass uses transparent physical material with very low roughness, full clearcoat, cool emissive tint, double-sided rendering, and `depthWrite: false`. Glass meshes are excluded from shadow casting in composers/window assemblers to avoid opaque dark panes. This provides convincing stylized glass without expensive transmission render passes or environment-map dependencies.

### 4.4 Emissive restraint

Only glass receives a tiny emissive lift (`0.025`) to keep panes luminous. Metal centers and blossoms rely on lighting/highlights rather than glow. This leaves room for Starlight Gardens emissive materials in later milestones.

## 5. Color utilities

`src/materials/color.ts`:

- `mixHex(from, to, amount)` interpolates authored sRGB colors in Three.js linear working space and returns a CSS hex string.
- `shadeHex(color, amount, shadowTint?)` lightens toward white for positive amounts or deepens toward a tinted shadow for negative amounts.

These utilities support generated accent shades (door inset panels, etc.) while preserving color-management correctness.

## 6. Palette organization

Generator-specific palettes remain with their families but feed the shared preset library:

- `CottagePalette`, `ShopPalette`, `GreenhousePalette`, `ShelterPalette`.
- `TREE_PALETTES` (`mint`, `blossom`, `apricot`).
- `BUSH_PALETTES` (`mintRose`, `berry`, `lilac`, `meadow`).
- `FLOWER_PALETTES` (`rose`, `lavender`, `butter`, `coral`, `cloud`).
- `GROUND_PLANT_PALETTES` (`grass`, `fern`, `bluefern`).
- `FOLIAGE_PALETTES` (`roseMint`, `skyBlue`, `apricot`).
- `MATERIAL_SAMPLE_PRESETS` provides the 12 representative validation-garden swatches.

Palette objects are frozen defaults and can be replaced through typed generator overrides.

## 7. Material samples in the garden

The `Material Sample Library` asset is a rounded cream display board holding twelve lathed sample domes on ceramic coasters:

1. Painted wood — rose pink
2. Natural wood — warm brown
3. Stone — lavender grey
4. Thatch roof — rose
5. Tile roof — coral
6. Canvas roof — lilac
7. Ceramic — warm cream
8. Plant surface — seafoam
9. Petals — pink
10. Leaves — mint
11. Glass — transparent aqua
12. Decorative metal — gold

Each dome uses the real preset through `MaterialLibrary.getPreset`, so the board is a live material test rather than a color chart. The inspector also lists all 14 material preset names.

## 8. Reuse and performance observations

- The validation garden's 26 assets report **114 unique material keys** in the shared library while the sum of per-asset material counts is higher, demonstrating cross-asset reuse.
- `MeshComposer` batches by material UUID and shadow flags, so each material usually becomes one draw batch per asset.
- Glass and other non-shadow-casting materials are separated by shadow flags to avoid incorrect shadows.
- M1 uses physical materials throughout for visual quality. M4/M11 should introduce cheaper standard/lambert tiers for distant vegetation/NPC crowds while keeping hero buildings/characters physical.
- No runtime texture maps are loaded; memory is dominated by geometry and a modest number of material objects.

## 9. Tests

`tests/unit/materials.test.ts` verifies:

- All required presets exist with intended roughness/clearcoat/metalness/sheen/side/transparency values.
- `getPreset` caching, distinct keys, color overrides, naming, key listing, size, and disposal event firing once.
- Direct `createPastelMaterial` behavior and color-mixing utilities.

GLB evaluation additionally confirms clearcoat, sheen, transparency, emissive, and vertex-color material data survive export/import for the sampled assets.

## 10. Limitations and future work

- No procedural normal/roughness textures or fabric weave maps yet; detail comes from geometry and PBR tuning.
- No environment map/IBL yet; highlights come from direct/hemisphere lights and tone mapping.
- No shader-level wind or subsurface scattering yet.
- `water` is defined but not used in M1.
- Physical materials are heavier than standard materials; later optimization should assign material tiers by asset importance.
- No material animation/emissive pulsing in M1; Starlight Gardens/activities can add that later.
