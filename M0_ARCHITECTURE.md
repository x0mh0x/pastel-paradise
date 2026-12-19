# M0 — Architecture

## 1. Architectural goals

The foundation is designed around four separations:

1. **Rendering is infrastructure.** `RendererEngine` knows how to draw a scene; it knows nothing about flowers, islands, quests, or React.
2. **Assets are pure procedural builders.** Geometry and material generation receive typed config and deterministic context, then return disposable instances.
3. **World content composes assets and behavior.** A `WorldRuntime` owns a scene and update loop. M0's `PreludeWorld` is a diagnostic implementation.
4. **UI is a projection.** React consumes immutable `GameStatus` snapshots and never reaches into Three.js objects.

## 2. Dependency direction

```text
                    ┌──────────────────────────────┐
                    │ src/app + src/ui (React)     │
                    │ presentation and lifecycle   │
                    └──────────────┬───────────────┘
                                   │ subscribe/start/dispose
                                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ src/core/Game.ts — composition root                             │
│ status snapshot • runtime wiring • failure containment          │
└───────────────┬───────────────────────────────┬─────────────────┘
                │                               │
                ▼                               ▼
┌───────────────────────────────┐   ┌────────────────────────────┐
│ src/rendering/                │   │ src/world/PreludeWorld.ts  │
│ RendererEngine • RenderLoop   │◄──│ WorldRuntime contract      │
│ AdaptiveQualityController     │   │ lights • exhibit motion    │
└───────────────────────────────┘   └──────────────┬─────────────┘
                                                   │
                       ┌───────────────────────────┴──────────────────┐
                       ▼                                              ▼
        ┌─────────────────────────────┐                 ┌─────────────────────────┐
        │ src/procedural/             │                 │ src/camera/             │
        │ contracts • registry        │                 │ PreludeCamera (M0 only) │
        └──────────────┬──────────────┘                 └─────────────────────────┘
                       │ uses
          ┌────────────┴─────────────┐
          ▼                          ▼
┌──────────────────┐      ┌────────────────────────┐
│ src/geometry/    │      │ src/materials/         │
│ modeling tools   │      │ palette + material lib │
└────────┬─────────┘      └───────────┬────────────┘
         └──────────────┬─────────────┘
                        ▼
             ┌──────────────────────┐
             │ src/utilities/       │
             │ SeededRandom • math  │
             └──────────────────────┘
```

`RendererEngine` depends on Three.js and rendering helpers only. `WorldRuntime` is defined in `core` and consumes `FrameInfo` from `rendering`, keeping the world contract small. Future gameplay systems will live behind world composition rather than inside renderer or UI modules.

## 3. Runtime composition

### 3.1 `Game`

`src/core/Game.ts` is the composition root:

- Creates `PreludeWorld` and `PreludeCamera`.
- Constructs `RendererEngine` with scene, camera, update, telemetry, and quality callbacks.
- Exposes `getSnapshot()` and `subscribe(listener)` for external state consumption.
- Publishes frozen `GameStatus` objects. Status includes phase, renderer label, quality tier, pixel ratio, FPS, draw calls, triangles, exhibit metadata, and an optional error message.
- Contains startup errors, tears down partial resources, and reports a UI-safe error state.
- Disposes renderer before world resources on shutdown.

React Strict Mode intentionally mounts effects twice in development. `Game` and `RendererEngine` are therefore idempotent on dispose and fully recreate their canvas and GPU resources on remount.

### 3.2 `WorldRuntime`

```ts
export interface WorldRuntime {
  readonly scene: THREE.Scene;
  update(frame: FrameInfo): void;
  dispose(): void;
}
```

This is the rendering shell's complete contract with scene content. `PreludeWorld` adds a seeded `foundationBloomAsset` instance and a soft four-light rig. It rotates and gently floats the bloom unless `prefers-reduced-motion: reduce` is active.

Future worlds can implement the same contract for menus, cutscenes, or island regions while `Game` remains the single runtime owner.

### 3.3 Camera boundary

`PreludeCamera` frames the diagnostic exhibit and backs away on narrow aspect ratios. It is explicitly not the final third-person camera. M6 will introduce the exploration camera rig in `src/camera/` without changing renderer ownership.

## 4. Rendering lifecycle

### 4.1 `RendererEngine`

Configuration in M0:

- `WebGLRenderer` with antialiasing, alpha transparency for the CSS pastel atmosphere, and high-performance preference.
- Clear alpha `0`; no opaque scene background.
- `outputColorSpace = THREE.SRGBColorSpace`.
- `toneMapping = THREE.ACESFilmicToneMapping`, exposure `0.94`.
- Shadow map enabled with `THREE.PCFSoftShadowMap`.
- Device pixel ratio capped by the adaptive quality tier.
- Canvas fills its container via CSS; internal drawing-buffer size is managed in device pixels.

`ResizeObserver` watches the container. A window `resize` listener is also installed as a fallback for DPR changes or older environments. Resize updates quality DPR, renderer size, camera aspect/projection, and calls an optional observer.

Teardown order:

1. Mark disposed and stop the loop.
2. Disconnect observers/listeners.
3. Dispose `WebGLRenderer` render lists and GPU resources.
4. Force context loss to release the browser WebGL slot promptly.
5. Remove the canvas from the DOM.

### 4.2 `RenderLoop`

`RenderLoop` wraps `requestAnimationFrame` with:

- Zero delta on the first frame.
- Clamped delta time (100 ms default) so tab switches do not create huge animation steps.
- Accumulated elapsed time and frame count.
- Start/stop idempotence.
- Injectable `FrameScheduler` for deterministic unit tests.

### 4.3 Adaptive quality

`AdaptiveQualityController` monitors frame time with hysteresis:

| Tier | Maximum renderer pixel ratio |
| --- | --- |
| `high` | `min(devicePixelRatio, 2)` |
| `medium` | `min(devicePixelRatio, 1.35)` |
| `low` | `min(devicePixelRatio, 0.85)` |

- Slow threshold: frame time above `1.35 × targetFrameMs` for 24 consecutive frames.
- Recovery threshold: frame time below `0.8 × targetFrameMs` for 180 consecutive frames.
- After a tier change, a 60-frame cooldown prevents oscillation.
- Invalid/zero frame samples are ignored.
- CSS layout dimensions never change; only internal resolution changes.

Later milestones can extend the tier presets with shadow-map resolution, post-processing, vegetation density, or LOD bias while keeping the same transition controller.

### 4.4 Telemetry

Every frame the engine updates an exponential moving average of FPS. Approximately every 500 ms it emits `{ fps, drawCalls, triangles, points, lines, frame }`. `Game` copies those values into its immutable status snapshot, so React re-renders at a low cadence rather than once per animation frame.

## 5. Resource ownership and disposal

GPU resources are not garbage-collected reliably by JavaScript alone. M0 makes ownership explicit:

- `DisposalRegistry` tracks `{ dispose() }` objects and cleanup callbacks. Disposal is idempotent; tracking after disposal throws.
- `MaterialLibrary` owns materials created through `createPastelMaterial` and disposes them once.
- `defineProceduralAsset` creates a private registry and material library per instance. Builders register owned geometry with `context.resources.track(...)`; the returned instance disposes both stores.
- `PreludeWorld.dispose()` disposes its asset instance and clears its scene.
- `RendererEngine.dispose()` owns the WebGL renderer/context/canvas.
- `Game.dispose()` orchestrates engine then world teardown.

Shared geometry within one asset (for example, one petal mesh reused by ten petals) is tracked once. Future inter-asset caches can introduce reference-counted resource packs, but ownership must remain explicit.

## 6. Material and color pipeline

`src/materials/palette.ts` defines named pastel anchors for cloud, cream, vanilla, butter, peach, coral, blush, rose, orchid, lavender, periwinkle, sky, aqua, mint, seafoam, and ink.

`createPastelMaterial(spec)` constructs a configured `MeshPhysicalMaterial` with defaults for roughness, clearcoat, sheen, emissive, vertex colors, side, transparency, and flat shading. `MaterialLibrary.get(key, spec)` caches by semantic key.

M0 uses physical materials for the hero diagnostic exhibit. Later asset families should use the lowest-cost material that preserves the art direction, and shared atlases/vertex colors should be preferred for instanced crowds and vegetation.

## 7. Color and lighting decisions

- Renderer output is sRGB; Three.js color management converts authored sRGB hex values into linear working space.
- Vertex colors are stored linear in float attributes. Gradients are sampled from `THREE.Color` stops.
- ACES filmic tone mapping compresses highlights while preserving a soft pastel look.
- `PreludeWorld` uses a hemisphere ambient fill plus warm key, cool fill, and rose rim directional lights. Only the warm key casts shadows (1024² map, tight orthographic frustum, bias/normal bias tuned for petals).
- Transparent canvas reveals the CSS radial atmosphere behind the scene, keeping the diagnostic exhibit lightweight and letting UI and lighting share one visual mood.

## 8. UI architecture

`FoundationExperience.tsx` is the only React component with runtime knowledge:

- Creates a `Game` inside `useEffect` against its viewport ref.
- Subscribes to status before calling `start()`.
- Unsubscribes and disposes in cleanup.
- Renders semantic brand, milestone chip, exhibit caption, telemetry dock, loading state, and error panel.

CSS in `src/styles.css` provides the pastel atmosphere, glass surfaces, responsive breakpoints, reduced-motion handling, and tabular telemetry typography. Fonts are bundled locally through `@fontsource-variable`.

No React state updates happen per frame. UI can be replaced or expanded without touching rendering or procedural code.

## 9. Error containment and reduced motion

- If WebGL2 creation or world setup fails, `Game` disposes partial resources, publishes `phase: "error"`, logs a developer error, and the UI shows a readable error panel.
- `prefers-reduced-motion: reduce` disables the exhibit's rotation/bob and CSS animation pulses while preserving rendering and telemetry.
- Renderer context-loss recovery is not implemented in M0; it is noted as a future hardening task for release milestones.

## 10. Extension map for later milestones

| Milestone | Extension point |
| --- | --- |
| M1 | Add generator families and serialization tooling behind existing procedural contracts. |
| M2 | Build protagonist modules under `src/characters/` using geometry/material toolkits. |
| M3 | Add skeleton, skinning, and `AnimationMixer` clips; world update advances animation. |
| M4 | Add terrain/region runtime implementing `WorldRuntime`; use instancing and disposal registries. |
| M5 | Register cottages, props, trees, flowers, lamps, paths, fences, and bridges as procedural assets. |
| M6 | Replace `PreludeCamera` with third-person rig; integrate Rapier; add player controller. |
| M7–M9 | Compose NPCs, interaction, quests, inventory, crafting, housing, and activities in gameplay modules independent of renderer/UI. |
| M10 | Expand React UI and audio; preserve snapshot boundary. |
| M11 | Add IndexedDB persistence and quality/performance tuning. |
| M12 | Release hardening, context-loss handling, accessibility, compatibility, and bundle optimization. |

This architecture intentionally leaves those systems unimplemented while making their eventual integration points explicit.
