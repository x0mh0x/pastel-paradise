# Runtime asset organization

Pastel Paradise is a code-first procedural 3D project. Production meshes,
characters, buildings, vegetation, and props are authored as deterministic
TypeScript generators under `src/procedural`, `src/characters`, `src/buildings`,
`src/vegetation`, and `src/props`.

- `public/assets/generated/` is reserved for optional serialized caches or
  baked runtime derivatives produced by project tooling.
- Generated files in that folder are ignored by Git unless explicitly promoted.
- No Blender files, scripts, exports, or desktop-modeling dependencies belong
  in this repository.
- M0 contains no production art assets. Its only mesh is the diagnostic
  `Foundation Bloom` renderer exhibit, generated in code at startup.
