# AGENT.md — Gesundheitspark Snowglobe

Interactive 3D snow globe for gesundheitspark.at. Stack: **Vite + Three.js (r187)**, plain ES modules, no framework. Everything is static — the production build in `dist/` can be hosted anywhere (GitHub Pages, Netlify, …).

## Commands

```bash
npm install
npm run dev       # dev server on :5173, serves public/ live (no build needed)
npm run build     # production build -> dist/
npm run preview   # runs the build first, then serves dist/ on :4173 (never 404s)
```

`vite preview` only serves `dist/`; `public/` is copied into `dist/` **at build time**. After adding/changing files in `public/`, rebuild before previewing or deploying.

## Layout

| File | Responsibility |
| --- | --- |
| `index.html` | canvas, shake button + hint, version badge |
| `src/main.js` | renderer, camera + OrbitControls, lights, composer (bloom), shake wiring, animation loop, version badge + `window.snowglobe` debug handle |
| `src/globe.js` | `GLOBE` constants, glass sphere, base, snow bed, night dome, stars, moon, inner lights |
| `src/snow.js` | `SnowSystem`: 2,600 GPU point flakes, CPU physics (fall, sway, settle, container clamp), shake = staggered release from the top |
| `src/logo.js` | loads and fits the customer logo (see below) |
| `src/style.css` | page styling, glassmorphism shake button, version badge |
| `public/models/logo.glb` | the customer logo (committed) |
| `public/vendor/draco/gltf/` | vendored Draco decoder for compressed GLBs |
| `.github/workflows/deploy.yml` | GitHub Pages pipeline (build `dist/`, deploy via `actions/deploy-pages`) |

Key geometry (`src/globe.js`): glass sphere `radius = 1.5`, `centerY = 1.55`; snow bed at `bedY = 0.78`; usable interior radius `SPHERE_R = radius * 0.96 = 1.44`.

## Hard-won gotchas (do not regress these)

- **Glass must have `depthWrite: false`** (`globe.js`). With depth writing on, the transmissive sphere occludes everything inside it — logo and snow render but are invisible. Verified in headless Chromium.
- **Logo GLB materials with high `emissiveFactor` wash out to a pastel smudge.** `logo.js` clamps `emissiveIntensity` to `0.22` on load. Keep that clamp.
- **Logo rendering is tuned for a semi-transparent, seam-free look.** The GLB's two heart meshes use `alphaMode: BLEND`; as separate transparent objects they double-blend where they overlap (visible seam) and painter-sort swap when the globe rotates. `logo.js` therefore merges all logo meshes into ONE mesh (`mergeGeometries` with groups, keeping the per-part materials) and sets `transparent=true, opacity=0.78 (LOGO_OPACITY), depthWrite=true, side=DoubleSide`. One draw call = no sorting jumps; depthWrite makes the overlap resolve per-fragment = no double-blend seam; snow still depth-tests against the logo. The GLB textures are fully opaque (alpha=255), so no alphaTest cutout is needed. Don't split the logo into multiple transparent meshes again.
- Shake behavior is "snowfall from the top": `SnowSystem.shake()` assigns each flake a random release delay (0–2.2 s) and `update()` respawns due flakes near the sphere top with slow terminal velocity (`TERMINAL = 0.38`). Don't revert to an explosive impulse — that looked broken.
- The on-page version badge (bottom-right, e.g. `v2.4 · logo: loaded`) and the `[snowglobe] …` console lines exist so you can confirm which bundle is live. Bump `VERSION` in `main.js` when behavior changes.
- UI accent color for the shake button is the logo purple `#915297` (see `:root` in `src/style.css`). There is no title header overlay anymore — keep it that way unless asked.
- `base: './'` in `vite.config.js` is intentional — it makes the build work under the GitHub Pages subpath (`/gesundheitspark-snowglobe/`). Don't change it to `/`.
- UI copy is German (Austrian audience). Keep it.

## Switching the logo

1. Export the logo as **binary glTF**: `public/models/logo.glb` (preferred). `logo.gltf` is also tried, in that order — see `CANDIDATES` in `src/logo.js`.
   - Blender / Figma / Illustrator can export GLB. Draco-compressed GLB works (decoder is vendored in `public/vendor/draco/gltf/`).
   - Embed textures in the GLB (single file). Keep it under ~5 MB.
   - Any real-world units are fine — the model is normalized by its measured bounding box, and re-centered automatically.
   - Tip: export with the model roughly centered at the origin; the loader recenters X/Z and stands the bottom on the snow bed anyway.
   - Avoid extreme `emissiveFactor` in materials — it gets clamped to `0.22` (see gotchas).
2. Rebuild / reload: `npm run dev` picks it up on refresh; for `npm run preview` or Pages, run `npm run build` (or just push — CI builds).
3. Verify: badge reads `… · logo: loaded`, console prints `[snowglobe] logo loaded from ./models/logo.glb`, and the logo is visibly standing on the snow bed inside the glass.

## Logo scaling — how the fit works (keep logos inside the glass)

All in `src/logo.js`:

- Target size: `TARGET_HEIGHT = 1.9` world units tall (the heart logo measures ~1.88 × 1.71 after fitting — "about double" the original 0.95).
- The loader measures the model's bounding box, sets `scale = TARGET_HEIGHT / size.y`, then runs `fitsInSphere(scale)`: all 8 box corners, after scaling and after being placed with the bottom at `bedY + 0.02` and centered on X/Z, must satisfy `x² + (y − centerY)² + z² ≤ SPHERE_R²` with `SPHERE_R = GLOBE.radius * 0.96` (= 1.44). If any corner pokes out, scale is reduced by 5 % until it fits.
- Final placement: `position = (−center.x·s, bedY + 0.02 − min.y·s, −center.z·s)` — bottom on the snow bed, horizontally centered.
- The logo also gets its own `SpotLight` aimed at its vertical middle (`bedY + size.y·scale/2`).

**To change the logo size:** edit `TARGET_HEIGHT` in `src/logo.js`. The sphere-fit guard guarantees the logo never clips through the glass regardless of aspect ratio — wide wordmarks are limited by width automatically because their top corners hit the narrowing sphere first. If a logo must be larger than the sphere allows, also raise `GLOBE.radius`/`centerY` in `src/globe.js` (the snow physics reads the same constants, so it adapts), but note the camera framing in `main.js` may need adjusting.

**To check the fit numerically** (headless, no browser needed):

```bash
node --input-type=module -e "
import('./src/logo.js'); // or replicate the box math on the GLB accessors
"
# or in the browser console on the running page:
(() => { const l = window.snowglobe.scene.children.find(c => c.type==='Group' && c.children.some(x=>x.isMesh));
  const b = new (Object.getPrototypeOf(l.children[0].geometry.boundingBox).constructor)();
  b.setFromObject(l); console.log(b.getSize(new (b.min.constructor)()).toArray()); })()
```

## Verification routine

- `npm run build` must pass.
- Snow logic can be tested headlessly: `node --input-type=module -e "import { SnowSystem } from './src/snow.js'; …"` — simulate `update(dt, t)` ticks, assert flakes settle (`settled` count rises) after `shake()` releases them from the top, and that no flake ends up outside `SPHERE_R`.
- Full visual check: serve `dist/` and screenshot with headless Chromium (SwiftShader flags `--use-angle=swiftshader --enable-unsafe-swiftshader`); toggle `globeGroup.children[0].visible` to compare with/without glass.
