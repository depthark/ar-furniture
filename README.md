# Aperture Home · AR Furniture Preview

A single-page web app that puts 3D furniture into your room through your phone camera,
so you can judge size and placement before committing to anything.

**Live:** https://depthark.github.io/ar-furniture/

No build step, no framework, no dependencies beyond Google's `model-viewer` from a CDN.

![Preview](preview.png)

The interface follows Apple's Human Interface Guidelines: SF system type on the standard
Dynamic Type scale, system colours with automatic light and dark appearance, 44pt minimum
touch targets, and an 8pt spacing grid. Contrast on every text style clears the 4.5:1 floor
in both appearances.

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
| Model list | Swap between the three bundled furniture models |
| Load your own furniture | Load a local `.glb`, `.gltf` or `.usdz` — stays on your device |
| Size | 10% to 400% — the main tool for getting real-world size right |
| Rotation | Spin the object on its vertical axis |
| Floor grid | Decorative floor grid, helps read orientation |
| Reset | Back to 100% and 0° |
| Save image | Exports the current 3D view as a PNG |

The dimensions strip above the controls shows the model's real-world width, height and depth
in metres, scaled by whatever the size slider is set to. Those figures are parsed from the
glTF accessor bounds of the file that actually loaded, so they are measured rather than
assumed.

## AR sizing

Worth knowing before you judge a measurement in AR: `model-viewer` fits the model to the
user's estimated camera height when it enters an immersive session, scaling it down until it
occupies a fixed fraction of the view. A 2.19 m sofa therefore lands at roughly 56% of its
real width, and the `scale` attribute only affects the on-screen preview, not the AR scene.

Set the Size slider to compensate — about 180% for the sofa puts it close to true size. The
dimensions strip reports the scaled figure, so you can dial it in by eye.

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
index.html    markup and the <model-viewer> element
styles.css    the design system: tokens, light and dark appearance, components
app.js        AR detection, model switching, transform controls, dimensions, screenshot
models/       bundled GLB furniture samples
preview.png   screenshot of the running app
```

## Verified

Checked in Chromium at 390×844 and 1264×900, in both light and dark appearance:

- all ten interactive controls meet the 44pt minimum touch target;
- every text style clears 4.5:1 contrast against its background;
- all three models load and report dimensions matching their geometry bounds;
- the size slider, rotation, grid switch and reset all update the scene and the readout;
- no console errors on load or across repeated model switches.

## Credits

- [`<model-viewer>`](https://modelviewer.dev/) — Google, Apache-2.0
- Sample models — [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)