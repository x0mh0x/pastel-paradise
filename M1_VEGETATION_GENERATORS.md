# M1 — Vegetation Generator Family

## 1. Overview

M1 adds five deterministic vegetation generators registered under `vegetation.*` kinds:

| Generator | Kind | Styles / variation | Typical role |
| --- | --- | --- | --- |
| Stylized Tree | `vegetation.stylized-tree` | `cloud`, `blossom`, `pom`; mint/blossom/apricot palettes | Orchard, blossom, cloudberry canopy trees |
| Flowering Bush | `vegetation.bush` | `pom`, `berry`, `leafy`; four palettes | Understory shrubs, flowering borders |
| Garden Flower | `vegetation.flower` | `daisy`, `tulip`, `pom`; five palettes | Colorful flower beds and planters |
| Ground Plant | `vegetation.ground-plant` | `grass`, `fern`; grass/fern/bluefern palettes | Tufts, rosettes, ground cover |
| Decorative Foliage | `vegetation.decorative-foliage` | `ribbon-palm`, `hosta`; three potted palettes | Potted ornamentals and entrance accents |

Every generator exposes typed config, deterministic seeded geometry variation, material reuse, bounds/metadata, validation, and disposal. None uses stock sphere/cone tree clichés; canopies are built from sculpted organic volumes, branches are swept curves, and flowers/leaves are custom curved botanical surfaces.

## 2. Shared botanical construction

### 2.1 Branching and trunks

Trees and bushes call `generateBranchPaths` with a forked deterministic `RandomSource`. The trunk and child limbs are Catmull-Rom curves swept with tapered radius profiles. Branch count, curl, spread, decay, and depth are config-driven, so silhouettes vary organically without losing coherence.

Flower stems use a single curved branch path with slight lean; ground plants and potted foliage use botanical surface rosettes rather than branch sweeps.

### 2.2 Canopy puffs

Canopy volumes use `createOrganicBlobGeometry` with:

- Harmonic lobes around the circumference.
- Deterministic 3D value-noise radius variation.
- Vertical squash per style.
- Baked vertex-color gradient from shadow → main canopy → light.
- Two or three blob templates reused across puffs in one asset.

Branches determine puff anchors near limb tips; a crown puff closes the silhouette. Blossoms/berries are placed on upper hemispherical surfaces using deterministic directions and alternating petal materials.

### 2.3 Petals, leaves, fronds, and blades

`createBotanicalSurfaceGeometry` supplies all petal/leaf/frond/blade surfaces:

- Tapered width envelope.
- Cup cross-section and arch/tip-lift curvature.
- Optional ruffled edges.
- Custom UVs and linear vertex-color gradients.

Materials use the shared `petal`, `leaf`, and `plantSurface` presets with colors supplied by named palettes.

## 3. Stylized Tree

Source: `src/vegetation/stylizedTree.ts`

### 3.1 Configuration

```ts
interface StylizedTreeConfig {
  height: number;
  trunkRadius: number;
  canopyRadius: number;
  branchDepth: number;       // 1–3
  childrenMin: number;       // 2–5
  childrenMax: number;
  maxPuffs: number;          // 3–32
  blossomDensity: number;    // 0–1.5
  style: 'cloud' | 'blossom' | 'pom';
  palette: TreePalette;
}
```

Defaults: height `3.35 m`, trunk radius `0.24 m`, canopy radius `1.12 m`, branch depth `2`, 2–3 children, max 16 puffs, blossom density `0.45`, `cloud` style, mint palette.

Palettes: `TREE_PALETTES.mint`, `.blossom`, `.apricot`. Each specifies trunk, trunk highlight, canopy shadow/main/light, and two blossom colors.

### 3.2 Style behavior

- **cloud:** six soft lobes, moderate amplitude, squash `0.90`, medium blossoms.
- **blossom:** six softer lobes, squash `0.94`, more numerous larger pale blossoms.
- **pom:** eight pronounced lobes, squash `0.84`, larger warm blossom poms and sculpted topiary-like canopy.

### 3.3 Validation and observed metrics

- Height `1–8 m`, trunk radius `0.06–0.8 m`, canopy radius `0.35–3.2 m`.
- Integer branch depth `1–3`; integer child bounds with `2 ≤ min ≤ max ≤ 5`.
- Integer max puffs `3–32`; blossom density `0–1.5`.
- Invalid inputs throw `RangeError`.

Observed validation-garden instances:

| Placement | Style | Meshes | Materials | Triangles |
| --- | --- | --- | --- | --- |
| Blossom Pom Tree | blossom | 4 | 4 | 7,412 |
| Cloudberry Tree | cloud | 4 | 4 | 3,388 |
| Apricot Lantern Tree | pom | 4 | 4 | 4,364 |

Four material batches per tree correspond to trunk, canopy, and two blossom colors. All canopy puffs and all blossoms of the same color merge into single meshes.

## 4. Flowering Bush

Source: `src/vegetation/bush.ts`

### 4.1 Configuration

```ts
interface BushConfig {
  radius: number;
  height: number;
  puffCount: number;      // 3–14
  stems: number;          // 3–6
  accentDensity: number;  // 0–1.5
  style: 'pom' | 'berry' | 'leafy';
  palette: BushPalette;
}
```

Defaults: radius `0.78 m`, height `0.88 m`, 7 puffs, 4 stems, accent density `0.55`, `pom` style, `mintRose` palette.

Palettes: `mintRose`, `berry`, `lilac`, `meadow`. Each defines stem, three leaf tones, and two accent colors.

### 4.2 Style behavior

- **pom:** rounded flowering puffs with medium blossom accents.
- **berry:** slightly flattened puffs with more numerous, smaller berry-like accents.
- **leafy:** stronger lobes, lower squash, fewer/smaller accents for foliage-first shrubs.

The crown puff is placed first; branch-tip anchors fill side puffs; golden-angle extra puffs fill remaining requested count. This keeps the silhouette natural even when `puffCount` exceeds available branch tips.

### 4.3 Validation and observed metrics

- Radius `0.25–2 m`, height `0.3–2.5 m`.
- Integer puffs `3–14`, integer stems `3–6`, accent density `0–1.5`.

Observed garden instances:

| Placement | Style | Meshes | Materials | Triangles |
| --- | --- | --- | --- | --- |
| Berry Pom Bush | berry | 4 | 4 | 4,400 |
| Lilac Cloud Bush | pom | 4 | 4 | 3,168 |
| Meadow Leaf Bush | leafy | 3 | 3 | 1,728 |
| Rose Pom Bush | pom | 4 | 4 | 2,688 |

## 5. Garden Flower

Source: `src/vegetation/flower.ts`

### 5.1 Configuration

```ts
interface FlowerConfig {
  style: 'daisy' | 'tulip' | 'pom';
  height: number;
  stemRadius: number;
  bloomRadius: number;
  petalCount: number; // 5–24
  leafCount: number;  // 0–10
  palette: FlowerPalette;
}
```

Defaults: `daisy`, height `0.72 m`, stem radius `0.026 m`, bloom radius `0.34 m`, 10 petals, 3 leaves, `rose` palette.

Palettes: `rose`, `lavender`, `butter`, `coral`, `cloud`. Each supplies stem, three leaf tones, three petal gradient tones, and metallic center color.

### 5.2 Style behavior

- **daisy:** two radial layers of slim cupped petals around a glossy golden center; outer ring count from config, inner ring rotated half-step.
- **tulip:** overlapping cupped outer petals tilted upward plus three upright inner petals; deeper cup for a closed tulip silhouette.
- **pom:** dense outer ring of rounded petals plus rotated inner ring with stronger upward tilt for a dahlia/pom form.

The stem is a gently leaning tapered sweep. Leaves attach at deterministic points along the stem, radiating at golden-angle offsets with seeded scale/tilt variation. The flower head receives a small forward tilt and seeded spin so blooms read well from the elevated garden camera.

### 5.3 Validation and observed metrics

- Height `0.2–3 m`, stem radius `0.008–0.12 m`, bloom radius `0.08–0.9 m`.
- Integer petal count `5–24`; integer leaf count `0–10`.

Observed garden instances:

| Placement | Style | Triangles |
| --- | --- | --- |
| Rose Dawn Daisy | daisy | 4,712 |
| Lavender Tulip | tulip | 3,304 |
| Butter Pom Dahlia | pom | 5,864 |
| Coral Story Daisy | daisy | 5,080 |
| Cloudbell Tulip | tulip | 3,304 |

Each flower merges into four batches: stem, leaf, petal, and metallic center.

## 6. Ground Plant

Source: `src/vegetation/groundPlant.ts`

### 6.1 Configuration

```ts
interface GroundPlantConfig {
  style: 'grass' | 'fern';
  height: number;
  radius: number;
  bladeCount: number; // 3–32
  palette: GroundPlantPalette;
}
```

Defaults: `grass`, height `0.46 m`, radius `0.42 m`, 15 blades, grass palette. Palettes: `grass`, `fern`, `bluefern`.

### 6.2 Style behavior

- **grass:** one narrow, gently arched blade template reused with seeded radial angle, outward tilt, length, width, and root offset. All blades merge into one leaf mesh.
- **fern:** one broad, ruffled frond template with arch and drooping tip reused around the rosette. `ruffleFrequency`/`ruffleAmount` create serrated/leaflet-like edges while keeping clean topology.

### 6.3 Validation and observed metrics

- Height `0.12–1.5 m`, radius `0.1–1.2 m`, integer blade count `3–32`.

Observed triangles: grass tufts `1,040–1,200`; fern rosettes `3,080–3,520`. Each ground plant is a single merged leaf-material mesh, ideal for future `InstancedMesh` scattering in M4.

## 7. Decorative Foliage

Source: `src/vegetation/decorativeFoliage.ts`

### 7.1 Configuration

```ts
interface DecorativeFoliageConfig {
  style: 'ribbon-palm' | 'hosta';
  potRadius: number;
  potHeight: number;
  frondCount: number; // 5–20
  height: number;
  leafWidth: number;
  palette: FoliagePalette;
}
```

Defaults: `ribbon-palm`, pot radius `0.42 m`, pot height `0.5 m`, 9 fronds, height `1.02 m`, leaf width `0.125 m`, `roseMint` palette. Other palettes: `skyBlue`, `apricot`.

### 7.2 Construction

- Closed lathed ceramic pot with foot, bulging body, rolled rim, hollow lip, inner floor, and vertex-color gradient from pot shadow → main → highlight.
- Lathed soil mound inserted into the rim.
- **ribbon-palm:** long strap fronds with high arch, slight negative tip lift, subtle ruffle, seeded radial orientation/tilt; inner shorter ring fills the crown.
- **hosta:** broad ruffled leaves with stronger cup and lower profile; inner upright leaves fill center.

### 7.3 Validation and observed metrics

- Pot radius `0.18–1 m`, pot height `0.2–1.4 m`.
- Integer fronds `5–20`, height `0.35–3 m`, leaf width `0.04–0.6 m`.

Observed garden instances: Rose Ribbon Palm **6,144 triangles**, 3 material batches; Sky Hosta **8,896 triangles**, 3 material batches.

## 8. Determinism, variation, and reuse

- All randomness comes from `context.random.fork(...)`; no `Math.random()` is used in generators.
- Same config + seed yields identical geometry digests and metadata. A different seed changes branch paths, puff placement, blossoms, blade angles, or potted frond placement while retaining the generator's style.
- Different style/palette configs yield clearly distinct silhouettes and colors (tested by geometry digest sets).
- Materials are shared through the world `MaterialLibrary`; identical colors across flower, bush, tree, and building planter keys reuse the same material instance.
- Puff/accent/blade/frond/post/pom templates are reused before `MeshComposer` batching.
- All default tree, bush, flower, ground-plant, and decorative-foliage assets pass `validateAssetInstance` with finite positions/normals, normalized UVs, valid indices, and finite bounds.

## 9. Limitations and future work

- No wind animation, swaying bones, or seasonal state is implemented in M1; vertex shader wind can be layered on these materials later.
- No runtime `InstancedMesh` scatter yet; ground plants/flowers are structured for it, but the validation garden places individual assets for inspection.
- Blossoms are sculpted pom volumes rather than fully modeled multi-petal mini flowers on trees/bushes; dedicated foreground flowers use full petal surfaces.
- No LODs or billboard impostors yet.
- No growth stages, procedural pruning, or botanical simulation; those belong to M4/M9.
- Sweeps use circular cross-sections; leaf/petal thickness is represented by double-sided surfaces, not solidified cloth.
