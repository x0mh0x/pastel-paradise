# M2 — Premium Protagonist Implementation Report

## 1. Summary

M2 introduces Pastel Paradise's first production-quality original protagonist: **Mira Sunwake**, an island wayfinder and botanist adventurer.

The character is generated entirely from procedural TypeScript/Three.js geometry. No Blender files, Blender scripts, desktop modeling tools, paid services, downloaded models, or external character-generation dependencies are used.

M2 is implemented on branch `m2-premium-protagonist`, created from the verified M1 commit `5b6d8faa146d47c096179075c7a17b4f80d91e23`. `main` and the M1 branch are preserved and are not merged or rewritten. The M2 feature commit hash and remote verification are recorded in the completion response.

M2 delivers geometry and presentation only. **No skeleton, skin weights, animation clips, or rig controller are implemented.**

## 2. Character design — Mira Sunwake

### 2.1 Personality and role

Mira is a warm, curious island wayfinder who maps tide pools, tends island gardens, and collects stories from every cove. Her silhouette and costume communicate adventure and botany rather than combat:

- A slightly oversized, softly shaped head with a tapered jaw and rounded chin.
- Large sea-glass eyes with warm amber inner rings, layered irises, pupils, and catchlights.
- Berry-rose hair gathered into a high side ponytail with a seafoam ribbon bow and trailing streamers.
- A coral petal vest with gold buttons and piping over a cream blouse with rounded puff sleeves.
- A seafoam neckerchief, broad leather belt with brass buckle, and hip pouch.
- A layered petal skirt: deep teal under-skirt, ten teal outer petals, and a scalloped cream petticoat peeking beneath.
- Bare arms and legs with modeled elbows, knees, wrists, ankles, hands, fingers, and feet.
- Cream ribbed knee socks and chestnut ankle boots with straps, gold buckles, rounded toes, and dark soles.
- Small golden leaf hairpins and a leaf charm on the opposite hip.

### 2.2 Color direction

| Role | Palette family |
| --- | --- |
| Skin | Warm peach with soft cheek blush and subtle freckles |
| Hair | Deep berry-plum to rose-mauve highlights |
| Eyes | Warm ivory whites, amber-gold inner iris, sea-glass teal body, deep teal rim |
| Primary garment | Coral / rose-pink vest |
| Secondary fabric | Warm cream blouse, sleeves, petticoat, socks |
| Supporting color | Seafoam / teal skirt, ribbon, neckerchief |
| Grounding neutrals | Chestnut leather boots/pouch, cocoa soles |
| Accents | Restrained warm gold on buttons, buckles, hairpins, charm, finial-like hardware |

The palette extends the M1 pastel world while giving the protagonist stronger focal contrast and a recognizable identity from a distance.

### 2.3 Originality

Mira is an original design. Her berry side-ponytail, sea-glass eyes, coral botanical vest, layered petal skirt, scalloped cream petticoat, leaf hairpins, and island-wayfinder role were developed specifically for Pastel Paradise. No copyrighted character, mascot, costume, logo, or commercial character design is reproduced.

## 3. Design decisions

1. **Human storybook proportions rather than mascot proportions:** the head is slightly enlarged for appeal, but the body has natural shoulders, torso, waist, hips, articulated limbs, hands, and feet. Total height is approximately 1.83 m including hair.
2. **Organic lofts instead of primitives:** the head, torso, blouse, vest, skirt, boots, palm, and shafts use custom radial superellipse lofts or garment shells; hair locks, arms, legs, fingers, trims, and ribbons use tapered sweeps along authored curves.
3. **Layered face construction:** eye whites, gradient irises, pupils, and two catchlights are separate domed layers with analytic normals. Eyelids/lashes and brows are swept geometry. The eyes are partially embedded into the head so the visible opening feels integrated rather than sticker-like.
4. **Warm integrated skin shading:** the head bakes subtle vertex-color variation from warm peach to lighter forehead, blush, and soft jaw shadow. Freckles are tiny raised domes rather than flat decals.
5. **Sculpted hair mass + authored locks:** a large organic back/crown mass provides volume; swept bangs, face-framing locks, back locks, crown strands, and ponytail tendrils provide silhouette and layering.
6. **Botanical outfit language:** the skirt uses reusable cupped botanical surfaces as overlapping petals, echoing the M1 flower generators and giving Mira a silhouette tied directly to Pastel Paradise's world.
7. **M3-ready hierarchy:** major parts are grouped around logical pivots (head/neck, shoulders, wrists, hips, ankles) without prematurely creating a skeleton.
8. **Shared M1 architecture:** the character uses `defineProceduralAsset`, `MaterialLibrary`, `DisposalRegistry`, `MeshComposer`, geometry validation, the existing renderer, and the existing React/Game snapshot boundary.
9. **Dedicated atelier, not the garden:** M2 uses a neutral studio floor/dais, warm key light, cool fill, rose rim, bounce light, soft shadow, and six controlled camera views.
10. **M1 remains accessible:** the default route now opens the M2 atelier; M1 remains at `/?experience=garden`, and M0 remains at `/?experience=prelude`.

## 4. Geometry architecture

### 4.1 New reusable character geometry modules

| Module | Purpose |
| --- | --- |
| `src/characters/geometry/radialLoft.ts` | Superellipse ring interpolation, radial loft solids with optional caps/colors, front/back surface evaluation, and open garment shells with angle-dependent top edges. |
| `src/characters/geometry/dome.ts` | Ellipsoid dome caps facing +Z with radial gradient vertex colors and analytic normals for eye whites, irises, pupils, catchlights, and freckles. |

These build on M1's `BufferGeometryBuilder`, `createParametricSurfaceGeometry`, `createSweepGeometry`, `createOrganicBlobGeometry`, `createBotanicalSurfaceGeometry`, `createRoundedFootprintGeometry`, `createRoundedSlabGeometry`, `createArchedSlabGeometry`, `createLatheGeometry`, transforms, normals, and validation.

### 4.2 Head and face

`src/characters/protagonist/head.ts`

- `HEAD_PROFILE`: 12 shaped rings from rounded chin through full cheeks/jaw, cranium, and closed crown. Each ring controls `radiusX`, `radiusZ`, center Z, and superellipse exponent.
- Head geometry: capped radial loft with baked skin/blush vertex colors and 60 radial segments.
- Ears: outer ear and warmer inner-ear sculpted organic volumes on both sides.
- Nose: small integrated organic button volume.
- Eyes: layered dome whites, vertex-colored gradient irises, pupils, large + small catchlights, and swept upper lash lines.
- Brows: separate swept arcs using a softer dedicated brow material.
- Mouth: thin curved smile sweep plus a subtle lower-lip volume.
- Freckles: eight tiny dome details across the nose bridge and cheeks, configurable through `ProtagonistConfig.freckles`.

### 4.3 Hair

`src/characters/protagonist/hair.ts`

- Two sculpted organic cap/crown masses with deep-to-light vertical gradients.
- Side-swept fringe composed of five separately authored swept locks with root/belly/tip radius profiles.
- Two long face-framing locks in front of the ears.
- Five layered back locks that break up the rear silhouette.
- Three crown strands sweeping toward the ponytail tie.
- High side ponytail made from four long, wavy, tapered sweeps plus a gathered base volume.
- Closed ribbon band, two sculpted bow loops, knot, and two trailing ribbon streamers.
- Two gold leaf hairpins tucked into the left temple.

### 4.4 Body and outfit

`src/characters/protagonist/outfit.ts`

- `Body.Core`: fitted hidden anatomy torso under clothing.
- `Outfit.BaseLayers`: cream blouse radial loft and skin core.
- `Outfit.Vest`: open coral garment shell with a scooped front neckline, higher back, shaped armholes/sides, coral-light neckline piping, front and back center seams, and four gold buttons.
- `Outfit.Scarf`: closed swept neckerchief band, knot, and two forward-draped tails.
- `Outfit.Belt`: shaped leather band, gold frame buckle, dark inset, and two gold studs.
- `Outfit.Skirt`: teal bell under-skirt plus ten vertex-colored teal botanical petals and twelve longer cream petticoat petals.
- `Outfit.Pouch`: rounded beveled leather bag, arched flap, gold clasp, and hip placement.
- `Outfit.Charm`: gold botanical leaf and teal bead hanging on the opposite hip.

### 4.5 Limbs, hands, socks, and boots

`src/characters/protagonist/limbs.ts`

- **Arms:** continuous tapered sweeps from inside the shoulder through elbow and forearm to wrist with profile changes for upper arm, elbow, forearm bulge, and wrist.
- **Puff sleeves:** gathered short sweeps with reduced-amplitude deterministic folds, rounded shoulder cap volumes, and coral cuff bands.
- **Hands:** custom superellipse palm lofts, four individually swept fingers with per-finger length/radius/forward offsets and palm-side curl, plus an articulated thumb. Hands are mirrored and rotated naturally at the wrists.
- **Legs:** continuous tapered sweeps with thigh, knee, calf, and ankle profile changes.
- **Socks:** knee-high cream sweeps with subtle vertical ribbing, tapered lower section inside boots, and rolled cuff rings.
- **Boots:** rounded beveled soles, organic elongated foot uppers, shaped ankle shafts, lighter rolled cuffs, darker ankle straps, gold outer buckles, and dark buckle insets.

### 4.6 Component hierarchy

```text
MiraSunwake
├─ Body
│  └─ Body.Neck
├─ Outfit
│  ├─ Outfit.BaseLayers       (Body.Core, cream blouse)
│  ├─ Outfit.Vest             (shell, piping, seams, buttons)
│  ├─ Outfit.Scarf            (band, knot, two tails)
│  ├─ Outfit.Belt             (band, buckle, studs)
│  ├─ Outfit.Skirt            (under-skirt, teal petals, cream petals)
│  ├─ Outfit.Pouch
│  └─ Outfit.Charm
├─ Head                         (pivot at neck top, y = 1.405)
│  └─ Head.Center               (local y = 0.155)
│     ├─ Head.Skin
│     ├─ Head.SkinDetails       (ears, inner ears, nose)
│     ├─ Head.Eyes              (whites, irises, pupils, catchlights, lashes)
│     ├─ Head.Brows
│     ├─ Head.Mouth
│     ├─ Head.Freckles
│     └─ Hair
│        ├─ Hair.Cap
│        ├─ Hair.Bangs          (fringe, face-framing locks, back locks)
│        ├─ Hair.CrownLocks
│        ├─ Hair.Ponytail
│        └─ Hair.Ribbon         (band, bow, streamers, hairpins)
└─ Limbs
   ├─ Arm.L → Hand.L
   ├─ Arm.R → Hand.R
   ├─ Leg.L → Boot.L
   └─ Leg.R → Boot.R
```

## 5. Material architecture

`src/characters/protagonist/materials.ts` adds 29 character-specific recipes through the existing `MaterialLibrary.get()` / physical-material factory. M1's shared preset catalog is not modified.

### 5.1 Skin and face

- **skin / skinVertex:** soft roughness `0.55`, low clearcoat `0.08`, subtle warm sheen. Vertex variant carries baked blush/light/shadow.
- **skinWarm:** inner ears.
- **eyeWhite:** low roughness `0.17`, clearcoat `0.7`, slight warm emissive lift.
- **iris:** vertex-colored amber → sea-glass → deep teal gradient, roughness `0.15`, clearcoat `0.82`.
- **pupil:** deep plum, glossy clearcoat.
- **catchlight:** white with restrained emissive glow.
- **lash / brow:** soft plum with light sheen, differentiated from skin and hair.
- **lip / lipLight:** moderate roughness, light clearcoat and sheen for a soft lip highlight.
- **freckle:** warm skin-adjacent matte tone.

### 5.2 Hair and fabric

- **hair / hairVertex:** deep berry base, roughness `0.36`, clearcoat `0.26`, rose-mauve sheen for sculpted highlights.
- **coralFabric / coralFabricLight:** matte-satin cloth response with coral sheen and double-sided open-shell support.
- **creamFabric / creamFabricShadow:** warm matte cloth with soft sheen.
- **tealFabric / tealPetal / creamPetal:** layered skirt cloth/petal materials with vertex-color gradients and double-sided rendering.
- **ribbon / ribbonLight:** smoother satin response for neckerchief and hair bow.
- **sock:** high roughness knit with soft sheen.

### 5.3 Leather and metal

- **leather / leatherLight / leatherDark / sole:** controlled clearcoat and warm sheen for chestnut boots, pouch, belt, straps, and soles.
- **metal:** restrained gold physical metal (`metalness 0.68`, roughness `0.28`) for buttons, buckles, hairpins, and charm.

All character meshes use `MeshPhysicalMaterial` and share the world `MaterialLibrary` in the showcase. Unique material count is **28** after batching; geometry/material batches are merged by `MeshComposer`.

## 6. Protagonist atelier

`src/world/ProtagonistShowcaseWorld.ts` + `src/camera/ProtagonistStudioCamera.ts` + `src/ui/ProtagonistExperience.tsx` + `src/protagonist.css`.

### 6.1 Environment

- Clean warm cream → blush → lavender → mint CSS studio atmosphere.
- Large matte blush-ivory circular floor.
- Low ivory beveled dais with a slim lathed foot and gold rim ring.
- Hemisphere ambient, warm key with 2048² soft shadow, cool fill, rose rim, and low warm bounce.
- Ground contact shadows are visible beneath the boots and dais.

### 6.2 Inspection views

| View | Framing |
| --- | --- |
| **Showcase** | Elevated hero three-quarter view, full body |
| **Front** | Symmetric full-body front |
| **Three-quarter** | Full-body 3/4 from Mira's left |
| **Side** | Full-body side profile showing ponytail, silhouette, outfit depth |
| **Back** | Full-body rear showing layered hair, vest seam, bow/pouch silhouette |
| **Face detail** | Close-up head/face and neckline inspection |

Camera controls: view buttons, pointer drag orbit, mouse-wheel zoom, double-click reset. Each named view sets explicit yaw, pitch, distance, target, and FOV. M2 does not animate the character; static presentation keeps silhouette review consistent.

### 6.3 UI

- M2 brand header with character name.
- Right glass panel: character introduction, six inspection buttons, active view chip, asset metrics/status, bounds, generator kind, milestone scope.
- Bottom-left live renderer telemetry: WebGL2, FPS, scene-load triangles, draw calls, adaptive quality.

## 7. Rigging readiness for M3

M2 deliberately contains **no** skeleton, bones, skin weights, or animation. The geometry is organized for M3:

### Ready now

- `Head` pivot is at the neck top (`y = 1.405`); `Head.Center` local offset `0.155` groups head/face/hair.
- `Arm.L/R` groups originate at shoulder joints (`x = ±0.172`, `y = 1.285`).
- `Hand.L/R` groups are child nodes at the wrist position with consistent local axes and mirrored rotation.
- `Leg.L/R` groups originate at hip joints (`x = ±0.092`, `y = 0.875`).
- `Boot.L/R` groups are child nodes at ground/ankle positions with outward foot yaw.
- Outfit pieces are separated into logical groups rather than one monolithic mesh.
- All geometry has clean normals/UVs and passes validation.

### Components needing special M3 treatment

| Component | Recommended treatment |
| --- | --- |
| Head skin + ears/nose | Mostly rigid to head bone; jaw/cheek blendshapes optional for expression. |
| Eye whites/irises/pupils/catchlights | Rigid to eye bones or head bone; add eyelid bones/blendshapes for blinks and gaze. |
| Brows/lashes | Facial bones or blendshapes for expression. |
| Hair cap/bangs/crown/back locks | Rigid to head bone initially; individual locks can get secondary spring bones. |
| Ponytail tendrils + ribbon streamers | Chain of 2–4 bones each with spring/damping; special handling for silhouette motion. |
| Neck | Blend head/neck/chest weights smoothly. |
| Arms | Continuous sweep can be skinned analytically along curve parameter; weight shoulder/elbow/wrist carefully. |
| Hands/fingers | Rigid palm weights plus individual finger chains; simplified weights may be used initially. |
| Legs/socks/boots | Continuous leg skin weights at hip/knee/ankle; socks follow calf/ankle; boots mostly rigid to foot/ankle bones. |
| Blouse/vest | Weight torso shell to hips/spine/chest; armholes/shoulder edges need care when arms lift. |
| Scarf band/tails | Band follows neck/chest; tails get 1–2 small bones or spring chains. |
| Skirt under-layer + petals | Weight top ring to hips, lower petals to skirt bones or spring chain; petals need collision limits against thighs. |
| Belt/pouch/charm | Belt follows hips; pouch mostly rigid to hip bone; charm gets one pendulum bone. |

### Recommended M3 order

1. Define humanoid bone hierarchy from the existing proportions.
2. Implement analytic skin binding for limbs/torso and rigid binding for head/hair/boots.
3. Validate deformation at shoulders, elbows, hips, knees, wrists, and neck.
4. Add eyelid/expression controls.
5. Add `AnimationMixer` controller and clips for idle, blink, walk, run, jump/land, wave, and gestures.
6. Add secondary motion for ponytail, ribbon tails, scarf tails, skirt petals, and charm.

## 8. Performance observations

Final production-preview screenshot metrics (1440×900, Microsoft Edge headless software rendering):

| Metric | Value |
| --- | --- |
| Asset triangles | **53,306** |
| Mesh count | **60** |
| Vertex count | **153,043** |
| Material count | **28** |
| Geometry count | **60** |
| Local bounds | **0.70 × 1.83 × 0.57 m** |
| Generation time | **~910 ms** in cold production preview; **~167–187 ms** in warmed dev captures |
| Live FPS | **45–60 fps** observed at High `1×` |
| Renderer scene-load triangles | **111,852** including shadow pass |
| Draw calls | **123** including shadow pass |

The character is intentionally detailed for hero presentation. Main-pass draw calls are bounded by material batches (60 meshes/geometries across 28 materials; some materials have separate shadow configurations). Shadow pass roughly doubles triangle load. Future NPC/crowd variants should use lower-detail hair/petal counts and cheaper material tiers.

## 9. Automated test results

### Unit tests

`npm test` → **15 test files passed, 61 tests passed**.

New M2 files:

- `tests/unit/protagonistGeometry.test.ts` (4 tests): radial loft caps/colors/bounds, surface evaluation, garment shell necklines, malformed loft rejection, dome normals/colors.
- `tests/unit/protagonist.test.ts` (7 tests): deterministic full-body generation, metadata ranges, geometry validation, hierarchy/pivots, no bones/skinned meshes, material assignment and vertex colors, private/shared disposal ownership, missing/malformed geometry reporting, all six camera views/orbit/zoom/reset, atelier world build/disposal.

All 50 M0/M1 tests remain passing unchanged.

### TypeScript

`npm run typecheck` → exit 0, no diagnostics.

### Production build

`npm run build` → exit 0:

- 88 modules transformed.
- CSS `32.15 kB` (`6.61 kB` gzip).
- JS `946.10 kB` (`253.03 kB` gzip).
- Existing Vite >500 kB advisory remains non-blocking.

## 10. Browser validation results

`npm run test:e2e` → **3 Playwright Edge tests passed** in ~3.1 minutes with one worker:

1. **M0 prelude** (`/?experience=prelude`) — WebGL2, live telemetry, resize, no errors.
2. **M1 validation garden** (`/?experience=garden`) — 26 ready assets, metadata inspection, deterministic seed regeneration, invalid seed handling, resize, no errors.
3. **M2 protagonist atelier** (`/`) — startup, WebGL2, metrics `ready`, all six view buttons update active view/label and render, pointer drag changes canvas, wheel zoom changes canvas, double-click resets, navigating to M1 and back recreates the atelier successfully, no console/page errors.

Only console **errors** fail tests. Three.js `0.187.0` emits one non-fatal warning that `PCFSoftShadowMap` has been removed and falls back to `PCFShadowMap`; this comes from the retained M0 renderer setting and does not affect rendering or validation.

## 11. Required screenshots

All screenshots are captured at 1440×900 with the same lighting, camera setup, UI, and presentation. They are committed under `docs/screenshots/` as required review artifacts.

### Showcase
![M2 protagonist showcase](screenshots/m2-protagonist-showcase.png)

### Front
![M2 protagonist front](screenshots/m2-protagonist-front.png)

### Three-quarter
![M2 protagonist three-quarter](screenshots/m2-protagonist-three-quarter.png)

### Side
![M2 protagonist side](screenshots/m2-protagonist-side.png)

### Back
![M2 protagonist back](screenshots/m2-protagonist-back.png)

### Face detail
![M2 protagonist face detail](screenshots/m2-protagonist-face-detail.png)

## 12. Files created and modified

### Modified from M1 baseline

```text
README.md
index.html
src/app/App.tsx
src/core/Game.ts
tests/e2e/foundation.spec.ts   (explicit M0 route)
tests/e2e/garden.spec.ts       (explicit M1 route)
```

### Removed obsolete marker

```text
src/characters/.gitkeep
```

### New character source

```text
src/characters/geometry/radialLoft.ts
src/characters/geometry/dome.ts
src/characters/protagonist/config.ts
src/characters/protagonist/materials.ts
src/characters/protagonist/proportions.ts
src/characters/protagonist/head.ts
src/characters/protagonist/hair.ts
src/characters/protagonist/outfit.ts
src/characters/protagonist/limbs.ts
src/characters/protagonist/protagonist.ts
src/characters/protagonist/index.ts
src/camera/ProtagonistStudioCamera.ts
src/world/ProtagonistShowcaseWorld.ts
src/world/protagonistTypes.ts
src/ui/ProtagonistExperience.tsx
src/protagonist.css
```

### New tests and deliverables

```text
tests/unit/protagonistGeometry.test.ts
tests/unit/protagonist.test.ts
tests/e2e/protagonist.spec.ts
docs/M2_IMPLEMENTATION_REPORT.md
docs/screenshots/m2-protagonist-showcase.png
docs/screenshots/m2-protagonist-front.png
docs/screenshots/m2-protagonist-three-quarter.png
docs/screenshots/m2-protagonist-side.png
docs/screenshots/m2-protagonist-back.png
docs/screenshots/m2-protagonist-face-detail.png
```

## 13. Known limitations

- Mira uses a deliberately stylized storybook/doll-like aesthetic; proportions and facial features are an artistic house-style choice, not photorealistic anatomy.
- Eyes are large and prominent, appropriate for the cozy stylized direction but not realistic.
- Hair cap/locks are sculpted procedural volumes rather than strand-based hair or textured cards.
- Hands and fingers are modeled and articulated in pose but intentionally simplified for stylized scale.
- Clothing is constructed as layered shaped surfaces/volumes, not simulated cloth; there is no runtime cloth deformation.
- M2 contains no skeleton, skin weights, facial blendshapes, blinking, lip sync, or animation; the character is static.
- Materials are procedural PBR without image textures, normal maps, or environment-map IBL.
- The atelier has no character regeneration/variant selector; it presents the fixed reference protagonist.
- Hero geometry is ~53k triangles and ~123 shadow-inclusive draw calls; lower-detail NPC/crowd LODs are future work.
- Three.js r187 logs a non-fatal fallback warning for the retained M0 `PCFSoftShadowMap` setting.

## 14. Future improvements

- **M3:** skeleton, skinning, facial controls, animation clips, secondary hair/ribbon/skirt/charm motion.
- Add eyelids/blendshape targets for blinks, smile variants, brow poses, and gaze.
- Add cloth-aware weight painting and skirt/petal collision limits.
- Add optional procedural fabric micro-normal/stitch detail and subtle skin subsurface approximation.
- Add outfit slot/customization architecture after rigging is stable.
- Add NPC proportion/palette/style variants derived from the same construction API at lower LODs.
- Add performance tier controls for shadow resolution, hair/petal counts, and material complexity.
- Consider fixing the shared renderer shadow enum to `PCFShadowMap` in a future infrastructure cleanup.

## 15. Stop point

M2 is complete for review. **Do not begin M3, rigging, skin weights, or animation until explicit user approval is given.**
