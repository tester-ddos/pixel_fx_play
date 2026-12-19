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
- Android/touch devices: on-screen D-pad and action buttons.

## Implemented systems

- Smooth horizontal camera follow, bounded ground lanes, jump height, grounded
  shadows, perspective scale, depth-sorted objects and pixel-snapped drawing.
- A traversable world with terrain tiles, trees, ore/crystal nodes, four NPCs,
  elemental enemies, dungeon and world-boss gates, a lake and an arena.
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
node tests/pixelfx-smoke.mjs
```

The browser entry point is `index.html`; smoke coverage is in `tests/`.
PixelFX's MIT license, upstream notice, provenance and usage guidance are in
`vendor/pixelfx/`, `THIRD_PARTY_NOTICES.md`, `UPSTREAM.md` and
`PIXELFX_USAGE.md`.

## Known limitations

- Multiplayer is explicitly a local `NetworkSyncStub`; simulated peers are
  not connected to a server and do not provide online PvP/shared-world play.
  Their chat bubbles are local demo messages; `setChatMessage(peerId, text,
  duration)` updates a simulated peer bubble.
- Character, NPC, creature and terrain art is assembled from pixel-snapped
  palette quads in code; no original v0.3.1 art pack was present in the
  supplied inputs. PixelFX renders real upstream effects and preview sheets.
- Bloom falls back to normalized RGBA8 targets when float color rendering is
  unsupported or its HDR framebuffers are incomplete. Point-light processing
  is capped by the selected graphics preset.
- Mobile performance was exercised only through browser touch-event checks,
  not on a physical Android device.
