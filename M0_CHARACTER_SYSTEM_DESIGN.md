# M0 — Character System Design

## 1. Status and artistic priority

Characters are the highest artistic priority of Pastel Paradise. The protagonist must feel original, recognizable, expressive, and premium — not like a generic rig assembled from spheres and capsules.

**No character is implemented in M0.** This document specifies the production architecture that M2 (protagonist modeling) and M3 (rigging and animation) will implement using the procedural pipeline in [M0_PROCEDURAL_ASSET_PIPELINE.md](M0_PROCEDURAL_ASSET_PIPELINE.md).

All character designs, names, silhouettes, outfits, and expressions must be original intellectual property. Do not reproduce copyrighted characters, mascots, logos, or proprietary trade dress.

## 2. Art direction for original characters

- **Appeal through proportion:** an original stylized silhouette with a large expressive head, compact torso, tapered limbs, and clearly readable hands and feet. Proportions should be tuned as an original house style rather than copied from an existing franchise.
- **Soft construction:** curved cheek and jaw volumes, rounded shoulders, tapered forearms, shaped calves, and intentional negative space between limbs.
- **Layered costume:** distinct undergarments, main garments, sleeves, collars, cuffs, hem trims, fasteners, and accessories. Clothing should have thickness and react visually to pose.
- **Expressive face:** sculpted eye sockets/lids, layered iris and highlight geometry, shaped brows, modeled mouth, cheek blush, and ears with readable inner forms.
- **Hair as sculpted mass:** a primary silhouette mass plus secondary locks and flyaway strands generated as curved, tapered forms rather than a helmet sphere.
- **Material contrast:** skin with soft subsurface-like warmth via tuned roughness/clearcoat/sheen, matte fabric, glossy eyes, soft leather, woven straw, enamel pins, and metallic accents.
- **Cozy island identity:** sunhats, ribbons, aprons, satchels, rolled sleeves, sea-glass charms, and botanical motifs should feel authored for Pastel Paradise's world.

## 3. Proposed module boundaries

```text
src/characters/
  contracts/           CharacterDefinition, proportions, part interfaces
  protagonist/         Original player-character definition and builders
  npcs/                Future cast definitions
  anatomy/             Body and head surface builders
  face/                Eyes, brows, lids, mouth, cheeks, ears
  hair/                Scalp caps, locks, braids, buns, ribbons
  clothing/            Garment pattern surfaces, trims, fasteners
  accessories/         Hats, bags, jewelry, tools, charms
  materials/           Skin, eye, hair, fabric, leather, metal presets
  rig/                 Skeleton definitions, binders, skin-weight tools
  animation/           Clip definitions, AnimationMixer controllers
  customization/       Outfit slots, colorways, validation
```

Modules depend on `geometry`, `materials`, `utilities`, and Three.js. Rendering and React never contain character construction logic.

## 4. Reusable construction API (planned)

The following interfaces describe the intended shape. They are design targets for M2/M3, not files currently exported by M0.

```ts
interface CharacterBuildContext extends ProceduralBuildContext {
  readonly rig: SkeletonDefinition;
  readonly pose: RestPose;
  readonly quality: 'hero' | 'npc' | 'background';
}

interface CharacterPartBuilder<TConfig> {
  readonly slot: CharacterSlot;
  build(config: TConfig, context: CharacterBuildContext): CharacterPart;
}

interface CharacterPart {
  readonly object: THREE.Object3D;
  readonly materials: readonly THREE.Material[];
  readonly bounds: THREE.Box3;
  readonly skinBinding?: SkinBinding;
  readonly morphTargets?: readonly string[];
}

interface CharacterDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly proportions: BodyProportions;
  readonly parts: readonly CharacterPartBuilder<unknown>[];
  readonly outfitSlots: readonly OutfitSlot[];
  readonly rig: SkeletonDefinition;
  readonly expressionSet: ExpressionSet;
}
```

`createCharacter(definition, overrides, seed)` will compose parts into a `CharacterInstance` with a root `Group`, `SkinnedMesh` parts, skeleton, named attachment sockets, metadata, bounds, animation controller hooks, and disposal. Each part remains independently rebuildable so outfit changes do not regenerate the entire character.

## 5. Separated construction concerns

### 5.1 Body geometry

- Define body proportions in a typed `BodyProportions` object: head scale, neck, shoulder width, torso taper, hip width, arm/leg length, wrist/ankle taper, hand/foot size.
- Build the torso as a custom lofted parametric surface with cross-sections for neck base, clavicle, bust/chest, waist, hips, and pelvis. Use an elliptical/superelliptical cross-section profile rather than a scaled sphere.
- Build limbs as tapered swept surfaces along rest-pose limb curves with radius profiles for shoulder, elbow, forearm, wrist, thigh, knee, calf, and ankle.
- Keep hidden seams and overlap zones deliberate; clothing covers some joins, while exposed skin blends with normals and material continuity.
- Hands require palm volume plus individually shaped thumb and finger segments in a relaxed rest pose. Feet include heel, arch, and toe-box forms with shoe fit in mind.

### 5.2 Head geometry

- Construct the head from a custom parametric/lofted surface with forehead, temple, cheek, jaw, chin, and back-of-skull cross-sections.
- Add subtle cheek fullness and chin taper for a charming original silhouette.
- Model ears separately with a curved outer helix and recessed concha using lathe/sweep/parametric tools; placement follows the head surface.
- Ensure the head supports facial rig attachment points and hair scalp masks.

### 5.3 Facial features

| Feature | Planned geometry approach |
| --- | --- |
| Eyes | Curved eye-white surface conforming to the face, separate iris/pupil discs with slight dome, clear corneal highlight layer or emissive catchlights. Blink via eyelid meshes or blendshapes. |
| Eyelids and lashes | Swept curved ribbons following eye contour; upper lid thicker and darker. |
| Brows | Tapered swept arcs with expressive pose controls. |
| Mouth | Curved lip/smile geometry with separate inner mouth cavity; support neutral, smile, open-surprise, and gentle-concern shapes through blendshapes or pose parameters. |
| Cheeks | Soft vertex-colored blush patches and optionally tiny raised cheek volumes; keep subtle and non-primitive. |
| Nose | Small stylized bridge/tip surface integrated into face silhouette. |

### 5.4 Hair

- A fitted scalp cap establishes hairline and volume without intersecting the face.
- Hairstyles are authored as data: list of locks with root/tip positions, control curves, width/taper profiles, twist, and layering order.
- A reusable swept-ribbon generator produces each lock as a curved tapered solid with a central ridge and optional twin-lobe cross-section.
- Bangs, side locks, back mass, braids, bun, ponytail, ribbons, and ornaments are separate modules that can be mixed.
- Hero hair uses several silhouette layers; background NPCs may use simplified lock counts while retaining character.

### 5.5 Clothing

- Garments are authored as pattern panels or body-offset surfaces, not painted textures on a naked base.
- Bodice/jacket: lofted surface offset from torso cross-sections with collar opening, shoulder seams, hem flare, and thickness at openings.
- Sleeves: tapered sweeps following arm rest curves, with puff/gather profiles, cuffs, and rolled layers.
- Skirts/trousers: flared or pleated parametric panels with hem thickness; trousers use two leg tubes joined at a shaped hip panel.
- Collars, lapels, pockets, belts, buttons, buckles, stitching ridges, and ribbon bows use extruded/swept profiles and material contrast.
- Clothing supports outfit colorways through material parameter sets and optional pattern motifs generated as geometry or vertex color.

### 5.6 Shoes and accessories

- Shoes: custom last-like rounded volumes built from superellipse cross-sections with sole layers, toe caps, straps, buckles, and heel/outsole thickness.
- Accessories: straw sunhat (lathe crown + wide brim + woven ribbon band), satchel (rounded extruded body, flap, straps, brass buckle), scarf/neck ribbon, bracelets, hairpins, and tool charms.
- Accessories declare attachment sockets (`head.top`, `hand.right`, `back.center`, `waist.left`) so customization and animation remain decoupled from mesh generation.

### 5.7 Materials

Character material presets will cover:

- Skin variants with soft roughness, subtle warm sheen, and restrained clearcoat.
- Eye gloss with separate iris gradient and emissive catchlight control.
- Hair with anisotropic-like sheen approximated through roughness bands/vertex color and optional strand highlights.
- Matte cotton, linen, denim-like weave via procedural micro-normal or vertex-color variation later, leather, knit, straw, painted wood, and enameled metal.

Use physical materials only where highlights matter (eyes, lips, hair, metal, enamel); use standard/lambert-style efficient materials for distant NPCs.

## 6. Skeleton and skinning plan

### 6.1 Skeleton

Proposed humanoid hierarchy:

```text
root
  hips
    spine
      chest
        neck
          head
            jaw (optional)
            eyeL / eyeR
            browL / browR
        clavicleL → upperArmL → forearmL → handL → finger chains
        clavicleR → upperArmR → forearmR → handR → finger chains
        backAccessorySocket
    thighL → calfL → footL → toeL
    thighR → calfR → footR → toeR
```

The rest pose should be a relaxed A-pose with slight elbow bend and separated limbs for reliable skinning. Bone positions derive from `BodyProportions`, so character variants share one rig definition generator.

### 6.2 Skinning

- Use `THREE.SkinnedMesh` with `THREE.Skeleton` and bone indices/weights in `skinIndex`/`skinWeight` attributes.
- For swept limbs, weights can be generated analytically from the same parameter along the limb that produced vertices: smooth blends around elbow/knee/shoulder/hip.
- For torso/clothing lofts, assign weights by height and lateral position with smooth falloff between hips, spine, chest, neck, and clavicles.
- For rigid accessories (buckles, satchel hardware, hairpins), bind 100% to one socket/bone or attach as children.
- Normalize weights and limit to four influences per vertex for WebGL compatibility.
- Keep hair/cloth secondary motion initially bone-driven; spring-bone physics can be evaluated later without changing the mesh pipeline.

## 7. Animation plan

- Use Three.js `AnimationMixer` with named clips and a controller that blends locomotion, idle, expression, and gesture layers.
- Clips may be authored as procedural `AnimationClip` tracks over generated bones rather than imported from external animation packages.
- Core locomotion set for M3: idle breathing/blink, walk, jog/run, jump, fall, land, turn; later: sit, gather, fish, garden, wave, nod, surprised, shy, celebrate.
- Root motion stays on a separate gameplay transform; in-place clips animate hips and limbs. The player controller drives world movement.
- Facial animation combines eyelid/brow transforms and small blendshape weights. Blink timing is randomized deterministically or driven by an expression controller.
- Procedural additive motion (breathing, hair sway, skirt sway) can layer on top of clips for liveliness.

## 8. Customization and outfits

- Define outfit slots: hair, hat/head accessory, top, sleeves, bottom, shoes, back accessory, hand accessory, necklace, charms.
- Each slot references validated part builders and material colorways.
- `rebuildSlot(character, slot, selection)` disposes only replaced part resources and preserves rig/skeleton.
- Outfit compatibility rules prevent clipping combinations or missing required underlayers.
- Save data stores stable part IDs, palette IDs, and seed; appearance can be reconstructed procedurally.
- NPC definitions reuse the same builders with distinct proportions, palettes, hairstyles, age cues, and costume modules, while keeping a coherent house style.

## 9. Quality gates

### M2 — Protagonist modeling gate

- Original silhouette passes a recognizable black silhouette test from front, three-quarter, side, and back.
- Head/face reads clearly at gameplay camera distance and close-up presentation distance.
- Visible modeled hands with fingers and modeled feet/shoes.
- Hair is layered and tapered, not a single sphere/cap.
- Outfit has at least three layered garment types with modeled thickness/trims.
- No final hero mesh relies on obvious primitive assembly.
- Procedural build is deterministic and disposes cleanly.
- Dedicated turntable/clip diagnostic scene and visual review evidence.

### M3 — Rigging and animation gate

- Skeleton drives all deformable parts without detached vertices or collapsed joints.
- Idle, walk, run, jump, land, wave, and at least three facial expressions work in-engine.
- Blended transitions are stable; no severe candy-wrapper artifacts at shoulders, elbows, hips, or knees.
- Skinning weights are normalized, limited to four influences, and unit tested.
- Outfit swap preserves rig and animation state.
- Performance measured at target desktop resolution; quality tier behavior documented.

## 10. Testing strategy for characters

- **Unit:** proportion validation, deterministic part seeds, weight normalization, bone hierarchy integrity, outfit compatibility, disposal counts.
- **Geometric invariants:** bounds, symmetry tolerances, finite positions/normals, no unintended disconnected components, triangle budgets per quality tier.
- **Snapshot metadata:** vertex/triangle/material counts per part revision; changes require intentional review.
- **Browser visual:** headless Edge screenshots of front/side/back/three-quarter views and key animation poses, reviewed by the team.
- **Runtime:** animation clip existence/duration, skeleton pose finiteness, FPS/triangle budget in diagnostic world.

M0 deliberately stops at architecture so the protagonist receives proper artistic attention in M2 rather than being rushed into placeholder geometry.
