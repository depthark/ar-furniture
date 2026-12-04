# Aperture Home · AR Furniture Preview

A single-page web app that puts 3D furniture into your room through your phone camera,
so you can judge size and placement before committing to anything.

**Live:** https://depthark.github.io/ar-furniture/

No build step, no framework, no dependencies beyond Google's `model-viewer` from a CDN.

![Preview](preview.png)

## Run it locally

```bash
python -m http.server 8000 --bind 127.0.0.1
# then open http://127.0.0.1:8000
```

A static server is required because ES modules and `.glb` fetches are blocked over `file://`.

## Use AR

- **Android** — open the URL in Chrome, tap the AR button. WebXR handles hit-testing,
  so you can walk the phone around and drop the sofa on the floor at true size.
- **iPhone / iPad** — AR Quick Look opens the native viewer. It needs a `.usdz` file,
  which only appears if you load one yourself via the file picker (or add `ios-src` to
  the `<model-viewer>` element for a sample).
- **Desktop** — 3D preview only. The AR button hides itself when AR cannot start.

The page must be served over **HTTPS** for camera access. GitHub Pages is HTTPS, so that
requirement is already met. Local development on `127.0.0.1` is treated as a secure context.

## Controls

| Control | What it does |
|---|---|
| Sample chips | Swap between the three bundled furniture models |
| Use your own furniture | Load a local `.glb`, `.gltf` or `.usdz` — stays on your device |
| Size | 0.1× to 4× — the main tool for getting real-world size right |
| Rotation | Spin the object on its vertical axis |
| Grid | Decorative floor grid, helps read orientation |
| Reset size | Back to 1.00× and 0° |
| Save screenshot | Exports the current 3D view as PNG |

The readout under the buttons shows the model's real-world footprint in centimetres,
scaled by whatever the size slider is set to.

## Bundled models

All three are Khronos glTF Sample Assets, modelled at 1 unit = 1 metre so AR placement is
true to size. The files below are byte-identical to the upstream `glTF-Binary` releases.

| Model | File | Size (W × H × D) | Source |
|---|---|---|---|
| Glam Velvet Sofa | `GlamVelvetSofa.glb` | 219 × 79 × 102 cm | [GlamVelvetSofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa) |
| Sheen Chair | `SheenChair.glb` | 83 × 69 × 57 cm | [SheenChair](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair) |
| Damask Chair | `ChairDamaskPurplegold.glb` | 83 × 69 × 57 cm | [ChairDamaskPurplegold](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChairDamaskPurplegold) |

## Bring your own furniture

Any glTF-Binary `.glb` works. Two things matter:

1. **Real-world scale.** Model at 1 unit = 1 metre and AR placement will be true to size.
   Free sources: Poly Haven, Sketchfab (CC-licensed), or your own CAD export.
2. **A Y-up origin at the base of the object.** Otherwise it sinks into or floats above
   the floor in AR.

For iPhone AR Quick Look, export the same model to `.usdz` (Reality Converter on macOS,
or any glb-to-usdz tool) and load it through the file picker.

## Files

```
index.html    markup, styles, <model-viewer> element
app.js        AR detection, model switching, transform controls, dimensions, screenshot
models/       bundled GLB furniture samples
preview.png   screenshot of the running app
```

## Credits

- [`<model-viewer>`](https://modelviewer.dev/) — Google, Apache-2.0
- Sample models — [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)