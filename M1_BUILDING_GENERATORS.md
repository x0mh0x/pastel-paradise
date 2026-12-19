# M1 — Building Generator Family

## 1. Overview

M1 introduces four reusable architectural generators registered under stable `building.*` kinds:

| Generator kind | Display name | Primary silhouette |
| --- | --- | --- |
| `building.cozy-cottage` | Cozy Cottage | Rounded painted-wood walls under an oval fluted bell/thatch roof. |
| `building.small-shop` | Small Shop | Rounded shopfront with curved gable tile roof, striped scalloped awning, display window, and flower sign. |
| `building.garden-greenhouse` | Garden Greenhouse | Rounded conservatory base under a transparent vaulted glass roof with structural ribs and eave rails. |
| `building.garden-shelter` | Garden Shelter | Open circular gazebo with turned posts, tiered platform, scalloped domed canopy, gold finial, and hanging poms. |

All four use `defineProceduralAsset`, typed configs, deterministic seeded variation, `MaterialLibrary` presets, `MeshComposer` batching, geometry validation, metadata, and world-shared resource ownership. None is assembled by stacking primitive boxes.

## 2. Shared architectural parts

`src/buildings/parts/architecture.ts` provides reusable detail assemblers:

### 2.1 Arched windows

`addArchedWindow(context, composer, parentMatrix, options)`:

- Beveled outer frame generated as a solid extruded arched ring with an inner hole.
- Slightly inset transparent glass pane with glass preset (`depthWrite: false`, low roughness, clearcoat, cool emissive tint).
- Rounded vertical/horizontal muntins with bevels.
- Optional flower box with rounded beveled planter, soil insert, mint leaf blobs, and alternating petal-colored blossoms.
- Local origin sits at the bottom-center of the outer frame on the wall surface; +Z points out of the wall, so the same assembler works on front, side, or angled walls via matrix transforms.

### 2.2 Arched doors

`addArchedDoor(context, composer, parentMatrix, options)`:

- Beveled arched trim frame with inner opening.
- Thick solid arched door panel in painted wood.
- Two raised rounded inset panels with a darker accent color.
- Rounded knob backplate and a lathed decorative-metal knob.
- Optional stone step slab extending outward.

### 2.3 Striped awnings

`addStripedAwning(context, composer, parentMatrix, options)`:

- Curved cloth cross-section extruded as beveled strips.
- Alternating pastel materials for stripes; composer merges all strips of each color into two draw batches.
- Rounded hanging valance tabs at the front edge.
- Cached materials make colorway changes config-driven.

### 2.4 Floral sign emblem

`addFlowerEmblem` composes six cupped petal surfaces around a lathed metal center. It is used as the Small Shop's dimensional logo medallion on a framed rounded signboard.

## 3. Cozy Cottage

Source: `src/buildings/cozyCottage.ts`

### 3.1 Configuration

```ts
interface CozyCottageConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofOverhang: number;
  roofFlutes: number;
  doorWidth: number;
  doorHeight: number;
  windowWidth: number;
  windowHeight: number;
  windowCount: number; // 0–4: left/right front, right/left side
  planterBoxes: boolean;
  palette: CottagePalette;
}
```

Default dimensions: width `3.25 m`, depth `2.75 m`, wall height `2.0 m`, roof height `1.55 m`, overhang `0.34 m`, twelve roof flutes, door `0.82 × 1.24 m`, windows `0.72 × 0.95 m`, four windows with planter boxes enabled.

Palette controls wall, trim, roof base/light/shadow, stone foundation, door, door accent, glass, planter, knob metal, and three blossom colors.

### 3.2 Construction

1. Rounded lavender stone foundation footprint (`width + 0.24`, `depth + 0.24`, height `0.34`, bevel `0.08`).
2. Rounded cream painted-wood wall shell from y `0.18` to wall top, bevel `0.11`.
3. Oval bell roof with closed underside and rolled eave; vertex-color gradient shadow → rose → light; seeded height jitter ±3–4% and rotational flute phase.
4. Lathed gold finial seated at the peak.
5. Arched mint door centered on the front with raised panels, brass knob, and stone step.
6. Up to four arched windows placed on the curved footprint; optional flower boxes add foliage and alternating blossoms.

Default asset metrics observed in the garden: approximately **15,568 triangles**, **15 meshes/materials**, bounds about `3.96 × 3.90 × 4.00 m` including roof overhang/finial/step. Seeded variation changes roof height/flute phase while preserving the configured dimensions and silhouette language.

### 3.3 Validation

- Width/depth `2–6 m`; wall height `1.3–5 m`.
- Roof height `0.6–4 m`; overhang at least `0.1 m`; integer flutes `0–32`.
- Door must fit facade; window dimensions must be positive and fit.
- `windowCount` integer `0–4`.
- Invalid inputs throw descriptive `RangeError`s before geometry generation.

## 4. Small Shop

Source: `src/buildings/smallShop.ts`

### 4.1 Configuration

```ts
interface SmallShopConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofOverhang: number;
  doorWidth: number;
  doorHeight: number;
  displayWindowWidth: number;
  displayWindowHeight: number;
  awningDepth: number;
  awningDrop: number;
  awningStripes: number;
  awningY: number;
  palette: ShopPalette;
}
```

Default dimensions: width `3.7 m`, depth `2.6 m`, wall height `2.15 m`, roof rise `1.22 m`, overhang `0.38 m`, seven awning stripes, awning depth `0.56 m`, drop `0.28 m`, attach height `1.69 m`.

Palette covers butter wall, cream trim, coral roof/light/shadow, lavender foundation, teal door/accent, glass, two awning colors, sign, emblem, and gold knob.

### 4.2 Construction

1. Rounded stone foundation and butter-cream rounded wall shell.
2. Closed curved gable roof extruded with bevel and vertex-color coral gradient; seeded roof-rise jitter ±3%.
3. Matching clipped gable infill panels on front and back.
4. Soft ridge roll with gold finials at both gable ends.
5. Arched teal shop door left of center with inset panels and brass knob.
6. Large arched display window right of center with muntins and a flower box.
7. Side arched window and small front attic window in the gable.
8. Seven-strip rose/cream curved awning with scalloped valance tabs.
9. Layered gold-bordered rounded signboard with a sculpted six-petal flower emblem.

Observed default metrics: approximately **17,308 triangles**. The shop is intentionally the most detailed facade to demonstrate signage, awning, glazing, and merchandise-window vocabulary for later village dressing.

### 4.3 Validation

- Width `2.4–7 m`, depth `2–6 m`, wall height `1.6–5 m`.
- Roof rise `0.6–3.5 m`, overhang ≥ `0.1 m`.
- Door/display window must fit.
- Awning depth/drop positive, stripes integer ≥ `2`, attach height within facade.

## 5. Garden Greenhouse

Source: `src/buildings/gardenGreenhouse.ts`

### 5.1 Configuration

```ts
interface GardenGreenhouseConfig {
  width: number;
  depth: number;
  wallHeight: number;
  roofRise: number;
  ribCount: number;
  ribRadius: number;
  doorWidth: number;
  doorHeight: number;
  sideWindowCount: number; // 0–2
  palette: GreenhousePalette;
}
```

Defaults: width `3.7 m`, depth `2.8 m`, wall height `1.18 m`, roof rise `1.48 m`, seven ribs, rib radius `0.045 m`, door `0.82 × 0.94 m`, two side windows.

Palette covers pale mint painted base, cream trim/frame, aqua glass, mint door/accent, lavender foundation, gold finial, and three blossom colors.

### 5.2 Construction

1. Rounded lavender stone foundation and pale mint rounded base wall.
2. Glass vault roof generated by `createCurvedGableRoofGeometry` with high-arch control values, thin modeled shell thickness `0.064 m`, and transparent glass preset. Glass meshes are excluded from shadow casting.
3. Structural ribs sampled from the exact vault curve and swept as slim cream frame tubes across the roof depth.
4. Ridge rail, both eave rails, and front gold finial.
5. Arched mint door with inset panels and stone step.
6. Two front flower-box windows flanking the door plus up to two side windows; planter blossoms alternate pink, butter, and lavender.

Observed default metrics: approximately **16,024 triangles**, **14 meshes/materials**, **48,072 vertices**, local bounds about `4.08 × 2.92 × 3.57 m`. Seeded variation jitters vault rise ±3% while ribs/profile update together.

### 5.3 Validation

- Width `2.2–7 m`, depth `2–7 m`, wall height `0.8–3.5 m`, roof rise `0.6–4 m`.
- Rib count integer `2–18`; rib radius `0.015–0.12 m`.
- Door must fit below roof eave; side window count `0–2`.

## 6. Garden Shelter

Source: `src/buildings/gardenShelter.ts`

### 6.1 Configuration

```ts
interface GardenShelterConfig {
  radius: number;
  postCount: number; // 4–10
  postHeight: number;
  roofHeight: number;
  roofFlutes: number;
  platformHeight: number;
  palette: ShelterPalette;
}
```

Defaults: radius `1.72 m`, six posts, post height `2.05 m`, roof height `1.08 m`, ten flutes, platform height `0.24 m`.

Palette covers lavender ceramic platform, peach floor, cream frame, lilac canvas roof/light/shadow, gold metal, and three hanging pom colors.

### 6.2 Construction

1. Lathed circular platform with rounded outer lip and raised inner floor disc.
2. One reusable turned-post lathe profile placed around the platform circle with base/capital rings; six posts share the same template.
3. Closed oval/circular bell canopy with scalloped flute deformation and canvas roof gradient.
4. Large lathed gold finial with turned stem, ring, and pearl tip.
5. Eight hanging petal-colored poms generated from one sculpted organic blob template and reused around the eave.

Observed default metrics: approximately **6,496 triangles** (lightweight open structure). Seeded variation jitters canopy height ±4%, rotational flute phase, pom angles, and pom scale.

### 6.3 Validation

- Radius `1.1–3.2 m`; posts integer `4–10`.
- Post height `1.2–3.5 m`; roof height `0.5–2.5 m`.
- Flutes integer `0–32`; platform height `0.08–0.8 m`.

## 7. Shared behavior and metrics

- **Determinism:** same config + seed → identical merged geometry digest, bounds, counts, and metadata.
- **Seed variation:** building roofs receive controlled seeded jitter; same config with a different seed produces different geometry digest without changing the art direction.
- **Materials:** shared semantic keys (e.g. `trim:#fffaf0`, `glass:#b8ebf7`) allow cross-asset reuse in the validation garden.
- **Geometry reuse:** common sub-geometries (window parts, door parts, awning strips, post templates, ribs, poms) are cloned/transformed and merged; final geometry count equals final mesh count because each merged material batch owns one geometry.
- **Disposal:** final merged geometry tracked by the world/asset registry; materials owned by the world library in shared mode. Standalone `.create()` calls still own and dispose private libraries.
- **Metadata:** kind, display name, revision, tags, seed, mesh/material/geometry counts, vertices, triangles, and precise bounds.
- **Validation:** every default building passes `validateAssetInstance` with finite positions, unit normals, normalized UVs, valid indices, and finite bounds.

## 8. Extension points

- Add roof styles (pagoda, onion dome, sawtooth, mansard) as new roof geometry functions and config discriminators.
- Add modular facade generators for shutters, awnings, bay windows, chimneys, balconies, hanging signs, and wall lanterns.
- Add interior shell/room modules only when housing/gameplay milestones need them.
- Add building-level collision proxy metadata in M6 without coupling to rendered geometry.
- Add LOD/revision metadata and optional serialized caches after real village draw-call budgets are measured.
- Keep every new detail assembled through reusable geometry/material utilities; do not introduce primitive-box buildings.
