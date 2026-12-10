# Gesundheitspark Snowglobe

An interactive 3D snow globe for [gesundheitspark.at](https://www.gesundheitspark.at),
inspired by [novikov.works/snowglobe](https://novikov.works/snowglobe/). Built with
[Three.js](https://threejs.org) and [Vite](https://vite.dev).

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
npm run dev      # local dev server
npm run build    # production build in dist/
npm run preview  # serve the production build
```

## Put the logo inside the globe

Export the logo as a binary glTF file and save it as:

```
public/models/logo.glb
```

On startup the app loads it, scales it to fit the globe and stands it on the
snow bed. Without the file the globe stays empty (only snow), which is the
default scaffold state.

## Controls

| Input            | Action              |
| ---------------- | ------------------- |
| `S` / button / click globe | shake the globe |
| drag             | orbit camera        |
| scroll / pinch   | zoom                |
