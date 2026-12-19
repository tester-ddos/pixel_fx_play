# Elemental Chronicles 2.5D

Playable browser Action RPG vertical slice using vanilla ES modules, a
480×270 logical pixel canvas, WebGL2 instanced rendering, Canvas2D fallback,
and vendored PixelFX 0.3.1 effects.

> This workspace is assembled from the uploaded 2.5D skeleton and the retained
> PixelFX integration patch. The earlier original-game ZIP was only a patch,
> not the full v0.3.1 source, so this build does not claim to restore that
> missing original project.

## Run

Serve this directory over HTTP (ES modules do not load from `file://`):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. On GitHub Pages, publish this directory as the
site root; runtime imports and asset paths are relative to the project.

## Controls

- `WASD` / arrows: move in the 2.5D ground plane; hold `Shift` to run.
- `Space`: jump; `J` / `Z`: three-hit basic combo; `K` / `X`: elemental skill.
- `Q`: cycle Fire, Water, Wood and Lightning; `E`: gather, use NPCs or gates.
- `F`: fish near the lake; press `Space` when the marker is inside the green zone.
- `I`: open/close inventory.
- Android/touch devices: virtual analog joystick and grouped action buttons.
- On touch devices, the game requests fullscreen and landscape orientation when
  you start. If the browser blocks either request, rotate the device manually.

The title screen includes character selection, game information, and working
audio/effects settings. Kael is the balanced starter; Mira is a female
spellcaster with her own sprite sheet and a stronger `Tinh Vu` elemental skill.

## Implemented systems

- Smooth horizontal camera follow, bounded ground lanes, jump height, grounded
  shadows, perspective scale, depth-sorted objects and pixel-snapped drawing.
- A traversable world with terrain tiles, trees, ore/crystal nodes, four NPCs,
  elemental enemies, dungeon and world-boss gates, a lake and an arena.
- A title/menu flow, playable character selection, readable NPC nameplates,
  interaction dialogue, and a 32x32 female character with idle/walk/jump/
  attack/skill/fishing animation frames.
- Combat, resource gathering, weapon/armor crafting, a four-step quest chain,
  weighted fishing, multi-floor dungeon minibosses, a local PvP bot/rank,
  inventory UI and localStorage saves.
- One existing `GameLoop`; PixelFX instances update there and render in back
  and front passes around the post-process/UI passes.
- WebGL2 instanced quads, ambient/day-night lighting, up to 16 point lights,
  half-resolution bright-pass/separable Gaussian bloom, ACES tone mapping and
  a Canvas2D fallback. The scene and bloom intermediates use RGBA16F when the
  browser supports float color rendering; otherwise the bloom targets fall
  back to normalized RGBA8. No WebGPU or Vulkan API is used: the
  "Vulkan-style" name describes the render-graph organization only.

## Validate

```sh
npm run check
node tools/validate-assets.mjs
```

The browser entry point is `index.html`; smoke coverage is in `tests/`.
`npm run check` runs gameplay, offline-save, sprite-atlas, PixelFX, and
touch-joystick smoke tests.
PixelFX's MIT license, upstream notice, provenance and usage guidance are in
`vendor/pixelfx/`, `THIRD_PARTY_NOTICES.md`, `UPSTREAM.md` and
`PIXELFX_USAGE.md`.

## Save import/export integration

`src/data/SaveSystem.js` provides local autosave, event-triggered saves,
`importSave(text)`, `importFile(file)`, `exportSave()`, `downloadSave()`, and
schema validation. `src/ui/SaveControls.js` provides the standalone mount API:

```js
import { SaveControls } from './src/ui/SaveControls.js';
SaveControls.mount(app.saveSystem, document.getElementById('save-controls'));
```

The browser entry point mounts the controls in the existing `#save-controls`
container and connects the app event system to `SaveSystem`. JSON files are
validated before being applied and are never sent over a network.

The files `assets/backgrounds/background_{wood,fire,water,metal}.json` are
authoring-only zone group manifests. Runtime background loading uses the
per-image far/near sidecars referenced by `ASSET_MANIFEST.json`; it does not
load those group JSON files through `SpriteAtlasLoader.getBackground`.

## Known limitations

- Multiplayer has no real local co-op AI and no network backend.
  `NetworkSyncStub` is disconnected and has no player fixtures, transport, or
  chat. The arena PvP opponent remains an existing local gameplay bot.
- Saves are local to the browser via `localStorage`. JSON export/import uses a
  file on the user's device only. There is no backend, database, WebSocket,
  remote account, or external network sync.
- The project now includes generated character, NPC, enemy, tile, prop, icon,
  and parallax PNG sheets. They are useful project-created art, but remain
  lower-detail than the inline visual references. The references were
  provided inline only and are absent from `assets/_references/`, so their
  original pixel dimensions cannot be verified here. PixelFX is separately
  vendored upstream art/effects.
- Bloom falls back to normalized RGBA8 targets when float color rendering is
  unsupported or its HDR framebuffers are incomplete. Point-light processing
  is capped by the selected graphics preset.
- Full-bleed mobile landscape scales the 480×270 canvas to the device viewport;
  very wide aspect ratios may stretch pixels horizontally. The portrait view
  asks the player to rotate instead of shrinking the game into a small frame.
- Mobile performance was exercised only through browser touch-event checks,
  not on a physical Android device.
