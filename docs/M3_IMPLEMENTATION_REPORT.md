# Pastel Paradise — M3 Implementation Report

**Milestone:** M3 — Character Rigging and Animation

**Protagonist:** Mira Sunwake

**Branch:** `m3-character-rigging-animation`

**M2 baseline commit:** `7771ffdceec133c6c389226b6c4933a9af2b4c29`

**Runtime:** React 19 + Vite 8 + TypeScript 7 + Three.js r187

## 1. Outcome

Mira Sunwake's approved M2 procedural character is now a fully skinned, animated character. The implementation adds:

- A 56-bone reusable skeleton built entirely in TypeScript.
- 60 `SkinnedMesh` objects sharing one `Skeleton`, converted from the original M2 geometry.
- Procedural, normalized skin weights with up to four influences per vertex.
- Six procedural clips: Idle, Walk, Run, Jump, Wave, and Celebration.
- A central `AnimationMixer`-based controller with crossfades, interruption, speed, pause/resume, reset, automatic return to idle, and disposal.
- Independent facial expressions using procedural morph targets.
- Stable, damped secondary motion on 14 hair, accessory, scarf, skirt, and pouch/charm bones.
- A dedicated M3 animation laboratory at `/` while preserving `/?experience=protagonist`, `/?experience=garden`, and `/?experience=prelude`.

No Blender, downloaded models, downloaded animations, external modeling software, or new dependencies were used. All geometry, rig data, clips, morph targets, and spring motion remain procedural TypeScript.

The M2 source asset (`src/characters/protagonist/**`) was not redesigned. The rigged asset preserves its geometry counts, materials, palette, proportions, outfit, hair silhouette, and accessories.

## 2. Rig architecture

Primary modules:

| Module | Responsibility |
| --- | --- |
| `src/characters/rigging/skeleton.ts` | Bone definitions, hierarchy, rest segments, hand/finger joint data, `Skeleton` creation |
| `src/characters/rigging/skinWeights.ts` | Region-aware procedural weights, normalization, `skinIndex` / `skinWeight` attributes |
| `src/characters/rigging/skinnedProtagonist.ts` | Converts the approved M2 meshes to `SkinnedMesh` objects and adds facial morph targets |
| `src/characters/animation/clips.ts` | Procedural `AnimationClip` generation |
| `src/characters/animation/CharacterAnimationController.ts` | Central clip registration and playback state machine |
| `src/characters/animation/ExpressionController.ts` | Independent morph-target expression and blink control |
| `src/characters/animation/SecondaryMotionController.ts` | Damped spring secondary motion |
| `src/world/ProtagonistAnimationWorld.ts` | M3 runtime composition, per-frame update, snapshots, and teardown |
| `src/ui/AnimationLabExperience.tsx` | Interactive animation laboratory |

### 2.1 Bone hierarchy

The rig contains **56 bones**. All bones use identity rest rotation; joint positions are defined in character-root rest coordinates, and each child stores its head offset relative to its parent head.

```text
Root
└─ Pelvis
   ├─ Spine
   │  └─ Chest
   │     ├─ Neck
   │     │  └─ Head
   │     │     └─ PonytailBase
   │     │        ├─ PonytailMid
   │     │        │  └─ PonytailTip
   │     │        ├─ RibbonBow
   │     │        ├─ RibbonTailL
   │     │        └─ RibbonTailR
   │     ├─ ScarfTailL
   │     ├─ ScarfTailR
   │     ├─ Shoulder_L → UpperArm_L → Forearm_L → Hand_L
   │     │  └─ Thumb1_L → Thumb2_L
   │     │  └─ Index1_L → Index2_L
   │     │  └─ Middle1_L → Middle2_L
   │     │  └─ Ring1_L → Ring2_L
   │     │  └─ Pinky1_L → Pinky2_L
   │     └─ Shoulder_R → UpperArm_R → Forearm_R → Hand_R
   │        └─ Thumb1_R → Thumb2_R
   │        └─ Index1_R → Index2_R
   │        └─ Middle1_R → Middle2_R
   │        └─ Ring1_R → Ring2_R
   │        └─ Pinky1_R → Pinky2_R
   ├─ UpperLeg_L → LowerLeg_L → Foot_L → Toe_L
   ├─ UpperLeg_R → LowerLeg_R → Foot_R → Toe_R
   ├─ SkirtFront
   ├─ SkirtBack
   ├─ SkirtLeft
   ├─ SkirtRight
   ├─ Pouch
   └─ Charm
```

Joint placement comes from `PROTAGONIST_PROPORTIONS`, the approved M2 head profile, and the live M2 `Hand.L` / `Hand.R` world matrices. Finger chains therefore match the M2 finger geometry in each hand's local space.

### 2.2 Skinned mesh construction

`buildRiggedProtagonist()`:

1. Builds the M2 source asset with shared world materials/resources.
2. Reads the M2 hand world matrices and creates the skeleton.
3. Traverses every M2 mesh, clones its geometry, and bakes the mesh world transform into the clone.
4. Classifies each mesh by its M2 hierarchy into an anatomical skin region.
5. Writes normalized `skinIndex` and `skinWeight` attributes.
6. Adds facial morph targets where appropriate.
7. Replaces the render mesh with a `SkinnedMesh` bound to the shared skeleton with an identity bind matrix.
8. Keeps all skinned meshes non-frustum-culled to avoid rest-pose bounds clipping during large gestures.

Result: **60 skinned meshes, 0 plain body meshes**, all sharing one 56-bone skeleton.

## 3. Skinning and weight generation

Weights are generated procedurally from rest-space vertex positions. `normalizeWeightMap()` removes invalid/zero weights, keeps the four strongest influences, and renormalizes the remainder to 1.0.

| Region | Weighting method |
| --- | --- |
| Head, face, hair cap, bangs, crown locks | Rigid to `Head` |
| Neck | Smoothstep bands across `Chest → Neck → Head` |
| Torso, base layers, vest, belt | Smoothstep vertical bands across `Pelvis → Spine → Chest` |
| Arms | Inverse fourth-power distance to shoulder/upper-arm/forearm/hand bone segments, three strongest influences |
| Hands and fingers | Vertices transformed into hand-local space, matched to the nearest thumb/index/middle/ring/pinky chain, then blended `Hand → finger 1 → finger 2` |
| Legs | Inverse fourth-power distance to upper-leg/lower-leg/foot segments |
| Boots | Height/depth blends across `LowerLeg`, `Foot`, and `Toe` |
| Skirt | Pelvis weight at the waist, blending radially into `SkirtFront/Back/Left/Right` toward the hem |
| Scarf | Chest/neck band at the collar, then `ScarfTailL/R` below the knot |
| Ponytail | Inverse distance to `PonytailBase/Mid/Tip` segments |
| Ribbon | Gold hairpins rigid to `Head`; bow to `RibbonBow`; streamers to nearest `RibbonTailL/R` |
| Pouch and charm | Dedicated `Pouch` / `Charm` bones, which are driven by secondary motion |

Validation checks every one of the **153,043 vertices**: four influences maximum, finite non-negative weights, valid bone indices, and weight sums within `0.999–1.001`.

Rigid attachment is limited to intentionally rigid details such as hairpins and small accessories. Body, clothing, limbs, hands, boots, scarf, and ponytail use blended skeletal deformation.

## 4. Animation architecture

### 4.1 Clip generation

`createProtagonistAnimationClips()` creates deterministic `AnimationClip` objects from sampled `QuaternionKeyframeTrack` and `VectorKeyframeTrack` data. No external animation file is loaded.

Secondary-motion bones are deliberately excluded from all clips. Skeletal clips animate only the primary body, leaving `Ponytail*`, `Ribbon*`, `Skirt*`, `ScarfTail*`, `Pouch`, and `Charm` free for the procedural spring layer.

### 4.2 Controller

`CharacterAnimationController` owns exactly one `AnimationMixer` per character and supports:

- Clip registration and duplicate-registration rejection.
- Playback and crossfading (`fadeIn` / `fadeOut`).
- Safe interruption of an active clip.
- Loop-repeat clips and `LoopOnce` + `clampWhenFinished` one-shots.
- Automatic return to Idle when Jump or Celebration finishes.
- Pause, resume, playback speed, and reset-to-idle.
- Status snapshots for the technical inspector.
- Idempotent disposal: remove listener, stop actions, uncache root, clear maps.

The controller never creates a render loop. `ProtagonistAnimationWorld.update(frame)` passes the renderer's delta time to the single controller, then updates expressions and secondary motion.

### 4.3 Clip descriptions

| Clip | Duration | Loop | Motion |
| --- | --- | --- | --- |
| **Idle** | 4.00 s | Repeat | Breathing through spine/chest, subtle pelvis weight shift, gentle head drift, relaxed arm sway, slight knee/foot softening |
| **Walk** | 1.00 s | Repeat | Alternating upper/lower legs, foot and toe counter-rotation, opposing arm swing, pelvis bob/shift, counter-rotating torso and stabilized head |
| **Run** | 0.62 s | Repeat | Larger stride, deeper knee lift, forward torso lean, bent pumping arms, stronger bounce, toe-off, head stabilization |
| **Jump** | 1.35 s | One-shot | Anticipation crouch, takeoff, root lift + airborne arm/tuck pose, descent, landing crouch, recovery |
| **Wave** | 1.20 s | Repeat | Right shoulder/upper-arm raise, bent elbow, oscillating forearm/wrist hand wave, head tilt and friendly torso response |
| **Celebration** | 2.00 s | One-shot | Double bounce with root lift, both arms raised, alternating arm pumps and torso twist, settling recovery to rest |

All clips are in-place showcase cycles. Jump and Celebration animate `Root.position.y`; no horizontal gameplay translation is applied.

## 5. Facial expression implementation

Expressions use lightweight procedural morph targets on the existing face geometry, not replacement meshes or textures.

- **8 face meshes** receive morph targets:
  - Eye materials: `blink`, `wide`
  - Brow material: `raise`, `curious`, `happyBrow`
  - Lip materials: `smile`, `surprise`, `curious`
- Targets are absolute-position morphs (`morphTargetsRelative = false`) and registered through `SkinnedMesh.updateMorphTargets()`.

`ExpressionController` maps:

| Expression | Active targets |
| --- | --- |
| Neutral | none |
| Happy | `smile`, `happyBrow` |
| Surprised | `raise`, `wide`, `surprise` |
| Curious | `curious` brow + mouth |
| Blinking | `blink` |

Weights interpolate with delta time. The controller also provides:

- Deterministic autonomous blink timing with a repeating interval sequence.
- Manual blink pulses that temporarily override the eye targets and then restore the selected expression.
- Sustained `blinking` mode.
- Reset and disposal.

Because expression weights are written directly to morph influences, they are independent from the skeletal animation controller. Happy can be held during Walk or Run, and locomotion can change without altering the expression.

## 6. Secondary-motion implementation

`SecondaryMotionController` owns **14 secondary bones**, each with pitch/yaw/roll damped springs (**42 spring channels total**):

`PonytailBase`, `PonytailMid`, `PonytailTip`, `RibbonBow`, `RibbonTailL`, `RibbonTailR`, `SkirtFront`, `SkirtBack`, `SkirtLeft`, `SkirtRight`, `ScarfTailL`, `ScarfTailR`, `Pouch`, `Charm`.

Implementation properties:

- Samples pelvis world-space velocity and acceleration after the mixer updates the skeleton.
- Combines motion acceleration, lateral/forward velocity, clip intensity, cadence, and per-bone phase offsets.
- Uses per-bone sway/vertical/lateral/forward response, stiffness, damping, and maximum angle.
- Base stiffness is `44`, damping `10.5`, and each bone is clamped to a safe angular range (`0.18–0.36 rad`).
- Delta time is clamped to `0.1 s`; integration uses substeps no larger than `1/30 s` with a bounded guard.
- No per-frame geometry allocation or reconstruction.
- Deterministic phase and forcing.
- `reset()` clears all angles, velocities, tracked pelvis motion, and restores identity rotations.
- Disposal resets the rig attachments and clears state.

The springs are driven after the skeletal mixer and before rendering, so the ponytail, ribbon streamers, skirt quadrants, scarf tails, pouch, and charm lag behind the body without competing with keyframe tracks.

## 7. Animation laboratory

Route: `/` (default M3 experience)

Controls:

- **Inspection:** Full body, Face close-up, drag orbit, wheel zoom, double-click reset.
- **Animations:** Idle, Walk, Run, Jump, Wave, Celebration.
- **Expressions:** Neutral, Happy, Surprised, Curious, Blink.
- **Playback:** Play, Pause, Resume, Reset, speed slider (`0.25×–2.00×`).
- **Technical inspector:** active animation, active expression, speed, bone count, skinned mesh count, triangle count, animation state, secondary-motion status, per-layer update cost, generator kind.
- **Telemetry dock:** renderer/WebGL version, FPS, scene load, draw calls, adaptive quality.

Preserved routes:

- `/?experience=protagonist` — M2 Protagonist Atelier
- `/?experience=garden` — M1 Asset Validation Garden
- `/?experience=prelude` — M0 Foundation Prelude

The interface reuses the established pastel storybook cards, Fredoka/Nunito typography, rounded translucent panels, and M2 studio lighting.

## 8. Performance measurements

### 8.1 Character and scene

| Metric | Measured value |
| --- | ---: |
| Bones | 56 |
| Skinned meshes | 60 |
| Asset triangles | 53,306 |
| Asset vertices | 153,043 |
| Materials | 28 |
| Geometries | 60 |
| Secondary-motion bones | 14 |
| Secondary spring channels | 42 |
| Rest bounds (meters) | 0.705 × 1.827 × 0.569 |
| Rigged asset generation (headless Node run) | ~906 ms |
| Browser full-body scene load | 111,852 triangles |
| Browser full-body draw calls | 123 |

The M2 source counts are preserved exactly: 53,306 triangles, 153,043 vertices, 60 meshes, 28 materials, and 60 geometries.

### 8.2 Runtime update cost

Headless Node benchmark over 600 consecutive Run frames at 60 Hz:

- Average complete world animation update: **~0.14 ms/frame**
- Smoothed controller/mixer update: **~0.01 ms**
- Smoothed expression update: **~0.01 ms**
- Smoothed secondary-motion update: **~0.01–0.02 ms**
- Observed maximum one-off world update in the run: **~3.4 ms** (initial warm-up frame)

Headless Edge browser inspector snapshots during the E2E run showed:

- **56–60 fps** in the live loop at High quality (`1×` pixel ratio)
- Animation/mixer update: **0.04–0.30 ms**
- Expression update: **0.00–0.12 ms**
- Secondary-motion update: **0.02–0.29 ms**

These are diagnostic measurements from the existing development machine and headless browser; they are not a guarantee for every GPU.

### 8.3 Production bundle

- 98 modules transformed.
- CSS: **36.33 kB** (7.24 kB gzip).
- JavaScript: **1,023.67 kB** (272.67 kB gzip).
- Vite emits the existing non-blocking `>500 kB` chunk-size advisory. The application remains a single showcase bundle at this milestone; code splitting is deferred to a later optimization pass.

## 9. Automated test results

Final validation on the M3 branch:

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed, no errors |
| Unit tests | `npm test` | **18 files passed, 74 tests passed** |
| Production build | `npm run build` | Passed, 98 modules transformed |
| Browser E2E | `npm run test:e2e` | **4 tests passed** in serial headless Edge |

### 9.1 Unit coverage added

`tests/unit/rigging.test.ts`:

- 56-bone count, names, hierarchy, and joint placement.
- Left/right finger chains.
- 60 skinned meshes bound to one skeleton, no plain meshes.
- Exact M2 geometry counts preserved.
- All 153,043 vertices have finite, valid, normalized weights and at most four influences.
- Facial morph dictionaries and position attributes exist on face meshes.

`tests/unit/animation.test.ts`:

- Required clip names, durations, track counts, and secondary-bone exclusion.
- Registration, initial Idle, crossfade weights, speed, pause/resume, reset.
- Interruption, one-shot completion, automatic return to Idle.
- Duplicate registration rejection and idempotent disposal.

`tests/unit/expressionSecondary.test.ts`:

- Happy/Surprised/Curious/Neutral switching.
- Expression persistence while locomotion changes.
- Manual blink pulse, automatic blink, sustained blinking, reset.
- Secondary-motion activation, bounded stability over repeated `0.1 s` steps, damping decay, and reset.
- M3 world build, snapshots, controls, updates, view state, and teardown.

Existing M0/M1/M2 tests remain unchanged and passing, except the M2 browser spec now navigates explicitly to `/?experience=protagonist` because M3 is the default `/` experience.

### 9.2 Browser E2E coverage

`tests/e2e/animationLab.spec.ts` verifies:

- M3 default startup, WebGL 2 context, live FPS, triangle telemetry, ready status, and generator identity.
- Inspector values: 56 bones, 60 skinned meshes, 53,306 triangles, playing state, stable secondary motion.
- All six animation controls and screenshot capture.
- All five expression controls plus face close-up.
- Pause, Play, Resume, Reset, and `1.50×` speed.
- Orbit drag, wheel zoom, and double-click reset.
- M0, M1, M2 routes remain reachable.
- Teardown and M3 re-entry with no browser console or page errors.

Existing M0, M1, and M2 browser specs also pass against their explicit routes.

## 10. Screenshots

All required M3 screenshots were captured from the production preview in headless Microsoft Edge at 1440×900.

### Idle

![Mira in Idle pose](screenshots/m3-idle.png)

### Walk

![Mira in Walk cycle](screenshots/m3-walk.png)

### Run

![Mira in Run cycle](screenshots/m3-run.png)

### Jump

![Mira in airborne Jump pose](screenshots/m3-jump.png)

### Wave

![Mira waving with raised bent arm](screenshots/m3-wave.png)

### Celebration

![Mira celebrating with raised arms](screenshots/m3-celebration.png)

### Facial expression

![Mira with a happy face expression in face close-up](screenshots/m3-face-expressions.png)

### Animation laboratory

![Complete M3 animation laboratory with controls and technical inspector](screenshots/m3-animation-laboratory.png)

The preserved M2 comparison screenshots remain in `docs/screenshots/m2-protagonist-*.png` and were not regenerated or committed as part of M3.

### Recording

No video recording was committed. The optional recording is omitted to keep the repository free of a large binary artifact; the eight required stills and the automated Playwright path cover every clip, expression, view, and control state.

## 11. Known limitations

- **No IK or foot locking:** Walk and Run are in-place FK showcase cycles. They avoid artificial root translation, but production locomotion will need foot-contact IK or root-motion matching to eliminate sliding on arbitrary terrain.
- **FK articulation only:** There are no twist bones, corrective shapes, or joint constraints. Extreme combined rotations may produce small shoulder, elbow, sleeve, or skirt clipping.
- **No cloth simulation:** Skirt, scarf, ribbon, and accessories use lightweight bone springs rather than collision-aware cloth.
- **Lightweight facial rig:** Expressions are procedural position morphs on existing face geometry, not a full jaw/eyelid rig. They intentionally remain subtle to protect the approved M2 face.
- **Single-character skeleton profile:** The controller, expression, and secondary-motion classes are reusable, but joint placement and response tables are tuned to Mira. NPCs will need their own proportion/skeleton profiles.
- **No animation state graph:** Crossfades and interruption are supported, but layered locomotion blending, additive gestures, and upper-body masks belong to later gameplay work.
- **Separate skinned meshes:** The 60 approved M2 meshes remain separate to preserve material and geometry quality. This keeps the character's draw count higher than a merged/atlas pipeline.
- **Automatic blink cadence is deterministic:** It uses a fixed interval sequence rather than randomized timing.
- **Non-blocking bundle advisory:** JavaScript is above Vite's 500 kB advisory threshold; runtime performance is still smooth in the observed environment.
- **Optional recording not produced:** See the recording note above.

## 12. Future improvements

1. Add foot-contact IK and root-motion matching for M4+ third-person movement.
2. Introduce an animation state graph with layered upper-body masks for locomotion + wave/expression combinations.
3. Add event markers for footsteps, landings, and accessory impulses.
4. Add NPC skeleton/profile presets and a shared humanoid rig builder.
5. Add collision-aware secondary motion for long hair and skirt layers.
6. Add richer facial controls (eyelid, jaw, cheek) if the approved character style permits.
7. Optimize draw calls through material atlasing or merged skinned batches while preserving visual parity.
8. Add code splitting or lazy loading for non-default milestone exhibits to reduce the initial bundle.

## 13. Git and scope status

- M3 is developed only on `m3-character-rigging-animation`.
- M2 and `main` are not modified or merged.
- No M4 island terrain, gameplay controller, or player movement system has been started.
- M3 stops here pending explicit approval.
