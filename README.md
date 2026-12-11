# Gesundheitspark Snowglobe

An interactive 3D snow globe for [gesundheitspark.at](https://www.gesundheitspark.at),
inspired by [novikov.works/snowglobe](https://novikov.works/snowglobe/). Built with
[Three.js](https://threejs.org) and [Vite](https://vite.dev).

See [AGENT.md](AGENT.md) for how to work on this repo with an AI agent, including
how to switch the logo and how logo scaling/fitting inside the glass works.

![snow globe](https://img.shields.io/badge/three.js-r187-0f766e) ![vite](https://img.shields.io/badge/vite-7-14b8a6)

## Features

- Glass snow globe (physical refraction material) on a golden base, night-sky dome with twinkling stars
- 2,600 snowflakes with individual sway, terminal velocity and settling on the snow bed
- **Shake** the globe via the button, by clicking the globe, or by pressing `S` — the snow swirls up and falls down again
- Orbit camera: drag to rotate, scroll to zoom (gentle auto-rotate when idle)
- Optional 3D customer logo inside the globe (see below)

## Run it

```bash
npm install
npm run dev      # local dev server (no build needed, picks up public/ live)
npm run preview  # builds dist/ first, then serves it at http://localhost:4173
```

Note: `vite preview` only serves `dist/`. Run `npm run build` first (or just use
`npm run preview`, which builds automatically) — previewing without a build
answers every URL with 404. Check the version badge in the bottom-right corner
and the `[snowglobe] …` line in the browser console to confirm which build is
live.

## Put the logo inside the globe

Export the logo as glTF and save it as:

```
public/models/logo.glb    (preferred, Draco-compressed GLB works too)
public/models/logo.gltf   (also tried, must sit next to its .bin/textures)
```

On startup the app loads the first file it finds, scales it to fit inside the
glass sphere and stands it on the snow bed, lit by its own spotlight. Without
a file the globe stays empty (only snow), which is the default scaffold state.

Troubleshooting:

- Check the browser console — the loader logs which URL it tried and why it failed.
- With `npm run dev` the file is picked up on reload automatically. If you serve
  a production build (`npm run build` / `npm run preview` / deployed `dist/`),
  re-run `npm run build` after adding the logo, because `public/` is copied into
  `dist/` at build time.

## Controls

| Input            | Action              |
| ---------------- | ------------------- |
| `S` / button / click globe | shake the globe |
| drag             | orbit camera        |
| scroll / pinch   | zoom                |
| hold `‹` / `›` side buttons | slowly rotate the globe left/right |
| touch: tap globe / `S` | shake; drag to rotate; pinch to zoom |

Mobile: text and buttons shrink and center on narrow screens (`max-width: 640px`),
the hint switches to touch wording on coarse-pointer devices, and the viewport is
locked to app-like single-scale. On touch devices a small **sensor button** appears
(bottom-left): on Android it enables automatically on first tap, on iOS it requests
`DeviceMotionEvent` permission — once active, physically shaking the phone triggers
the snowfall animation (threshold + 1.5 s cooldown). Requires HTTPS (Pages is fine).
