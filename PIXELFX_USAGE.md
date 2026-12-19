# PixelFX usage in Elemental Chronicles

## Runtime architecture

`PixelFXManager` is owned by `ElementalChroniclesVulkanApp`. Its `update(dt)` runs from the existing `GameLoop` update callback. The manager draws transparent layers to reusable Canvas2D surfaces; `RenderGraph` composites `back` into the offscreen world before post-processing and `front` after post-processing but before the crisp HUD. It does not start a second game loop.

```js
const manager = app.pixelFX;

const id = await manager.spawn('water/splash', {
  x: worldX,
  y: worldY,
  seed: 1234,
  scale: 1,
  palette: ['#102c46', '#247ca0', '#70d9e8', '#e6ffff'],
  layer: 'front',
  priority: 2,
  tag: 'interaction'
});

manager.setPosition(id, nextWorldX, nextWorldY);
manager.stopById(id);
manager.stopByTag('interaction');
```

## Manager API

- `registerEffect(id, loader)`: register a lazy module loader.
- `hasEffect(id)`: test the effect registry.
- `getEffect(id)`: return an already-loaded upstream module, or `null` before lazy loading.
- `spawn(id, options)`: asynchronously lazy-load and create an effect instance. Returns its instance ID, or `null` on unsupported module, budget rejection or load failure.
- `update(dt)`: advance all instances; finished one-shots and stopped loops are cleaned up.
- `render(renderer, camera, 'back'|'front')`: composite transparent PixelFX surfaces through a Canvas2D context; the existing render graph uploads those surfaces as nearest-filtered overlays.
- `setPosition(id, worldX, worldY)`: update an instance's world-space origin.
- `stopById(id)`, `stopByTag(tag)`, `clear()`: lifecycle controls.
- `setQuality('LOW'|'MEDIUM'|'HIGH'|'ULTRA')`: set active-effect and effect-cost budgets.

PixelFX's verified `createFx` contract supports `x`, `y`, `flip`, `angle`, `seed`, `palette`, `light`, and effect-specific options. `PixelFXManager` adds `scale`, `layer`, `z`, `priority`, `tag`, and `skipBack` (for modules whose back pass paints a full-scene backdrop). Position is world-space; the manager subtracts camera offsets once at render time. PixelFX's own `meta.origin` is used as the local anchor.

## Quality and particle budget

| Quality | Max active effects | Approx. effect-cost budget |
|---|---:|---:|
| LOW | 3 | 8 |
| MEDIUM | 8 | 20 |
| HIGH | 16 | 36 |
| ULTRA | 24 | 48 |

PixelFX's public `createFx` wrapper does not expose a global per-particle limiter for each effect's internal simulation. The manager therefore uses a conservative per-effect cost budget plus an active-instance cap; it does not claim to hard-cap individual upstream particle objects. Low quality rejects additional high-cost effects first through the same budget gate.

## Currently registered effects

- `fire/torch`, `fire/campfire`
- `water/ripples`, `water/splash`
- `lightning/spark-arc`
- `weather/falling-leaves`, `weather/fireflies`
- `nature/leaf-storm`
- `transitions/diamond-wipe`
- `ui/achievement`
- `pickups/collect-burst`

All are upstream effect modules. No fake/custom replacement effects were added. Fireflies and falling leaves are ambient loops; splash, collect burst and achievement are one-shots.

## Sprite-sheet export

From the project root, run the vendored exporter:

```bash
node vendor/pixelfx/tools/render.mjs water/ripples --sheet
```

For example, export selected integration effects:

```bash
node vendor/pixelfx/tools/render.mjs fire/torch water/ripples lightning/spark-arc weather/falling-leaves ui/achievement pickups/collect-burst --sheet --out vendor/pixelfx/exports
```

The exporter writes a transparent PNG spritesheet and Aseprite-style JSON containing frame rectangles, frame durations, and `meta.pixelfx` metadata (fps, loop, frame size, pivot, columns). The runtime `AssetManager.loadPixelFxSpriteSheet()` validates frame dimensions/bounds, durations and anchor bounds, and normalizes the pivot, including PixelFX's actual `[x, y]` pivot array. Effects that paint a full-scene backdrop (such as Fireflies) should export a single pass to keep the overlay transparent:

```bash
node tools/export-pixelfx-layer.mjs weather/fireflies --layer front
```

That helper exports `front`, `back` or `all` passes without changing upstream effect code. The Fireflies front-pass export is stored as `vendor/pixelfx/exports/weather/fireflies/fireflies-front.png` with its matching JSON; the full-scene opaque version is deliberately not shipped as a transparent overlay.

## Preview

Serve the project over HTTP (not `file://`) and open `pixelfx-gallery.html` for the rendered contact-sheet gallery. `pixelfx-gallery-live.html` is an optional live canvas preview using the runtime manager. The game itself remains at `index.html`.

## Adding a new upstream effect

1. Copy the required effect module and its category `_lib.js` helper into `vendor/pixelfx/src/fx/<category>/`.
2. Check every import in that module/helper against the vendored `src/core` and category files.
3. Add a lazy `import()` entry in `src/engine/PixelFXManager.js`.
4. Add the effect to the gallery and render a contact sheet with `tools/render.mjs`.
5. Run the smoke tests and verify the effect against the game's coordinate/pivot conventions.
6. Preserve upstream file headers, license and NOTICE attribution.
