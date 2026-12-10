# Logo model

Place the customer logo as a binary glTF file here:

```
public/models/logo.glb
```

The globe automatically loads `models/logo.glb` on startup, scales it to fit
inside the globe and places it on the snow bed. Until the file exists, the
globe renders empty with falling snow.

Recommended export: Blender / Illustrator / Figma → glTF 2.0 `.glb`,
optimized (draco or quantized) to keep the file small.
