# Compressing the avatar (`public/models/avatar.glb`)

The original export is kept at `assets-src/avatar.original.glb` (not served with the site).

## Result (Dec 2026)

| File | Size |
|---|---|
| Original (5 animations) | 1,970 KB |
| Compressed (4 animations, Meshopt + WebP) | **719 KB** (−63 %) |

## Steps

1. **Remove unused animations** (FallingDown is not used by the site).
   `scripts/drop-animations.mjs` edits only the glTF JSON (animation list); `optimize` then prunes the orphaned data.

```powershell
node scripts/drop-animations.mjs assets-src/avatar.original.glb assets-src/avatar.noFall.glb FallingDown
```

2. **Compress** with glTF Transform (downloads `@gltf-transform/cli` from npm on first run):

```powershell
npx --yes @gltf-transform/cli@4 optimize assets-src/avatar.noFall.glb public/models/avatar.glb --compress meshopt --simplify false --join false --flatten false --instance false --palette false --texture-compress webp --texture-size 1024
```

### Why these flags

| Flag | Reason |
|---|---|
| `--simplify false` | Keep the face and body exactly as exported (no polygon reduction). |
| `--join false --flatten false --instance false` | `src/world/Guide.jsx` finds the shirt, trousers and boots **by mesh name** (`Outfit_Top`, `Outfit_Bottom`, `Outfit_Footwear`) to paint the workwear. Joining meshes would merge them. |
| `--palette false` | Each clothing piece must keep its own material (the workwear shaders replace them one by one). |
| `--compress meshopt` | Compresses geometry **and animation**. Requires the Meshopt decoder in the loader (`src/lib/assets.js`). |
| `--texture-compress webp --texture-size 1024` | Smaller textures; three.js reads WebP via `EXT_texture_webp`. |

## Things the site code handles for the compressed file

- **Meshopt decoder**: `src/lib/assets.js` calls `MeshoptDecoder()` (in three-stdlib it is a *factory*; pass the returned object, not the function).
- **Quantised positions** (`KHR_mesh_quantization`): raw vertex positions are packed integers, not metres. `addBindPositions()` in `Guide.jsx` rebuilds metre positions from the skeleton at load time, so the workwear masks stay correct.

## Check after re-compressing

- Animations present: `StandingGreeting, NeutralIdle, Waving, React`
- Meshes named `Outfit_Top`, `Outfit_Bottom`, `Outfit_Footwear` still exist
- Open the site with `?debug`: hard hat, vest, trouser bands and boots in the right places
