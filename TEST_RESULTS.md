# Test results

## PASS

- `npm run check`: game-system smoke suite covers localStorage save/restore,
  three-hit combat, stamina skills and elemental reaction, quest progression,
  weapon crafting, fishing reward, dungeon floor progression, world-boss gate,
  PvP rank, player movement/collision, camera follow, depth sorting, graphics
  preset budgets, PixelFX frame rendering, peer movement and chat-message
  normalization/expiration.
- `node tests/pixelfx-smoke.mjs`: all 11 registered upstream effects rendered
  non-empty frames; fireflies front pass retained transparent pixels; manager
  registration, lazy cache, position/scale/camera, cleanup, quality cap and
  sprite-sheet metadata validation passed.
- `node --check` over all project JavaScript modules: PASS.
- Relative module-resolution scan across 70 `.js`/`.mjs` files: PASS.
- Browser launch from `index.html` served over HTTP: PASS. WebGL2 reported
  active at 480×270; RGBA16F scene color and both 240×135 RGBA16F bloom
  targets were framebuffer-complete. The bright-pass/blur/composite ran with
  zero GL errors.
- Bloom fallback check: PASS. Forced the normalized RGBA8 path in-browser;
  both fallback framebuffers were complete, then restored HDR targets and
  rendered with zero GL errors.
- Browser chat-bubble check: PASS. A simulated peer's bubble rendered to the
  UI canvas with the expected opaque bubble pixel; its message setter and
  expiry are also covered by `npm run check`.
- Browser gameplay checks: movement, camera follow, basic attack, inventory
  open/close, resource gathering and fishing reward: PASS.
- Browser fallback simulation: Canvas2D fallback initialized and rendered test
  world pixels plus UI overlay: PASS.
- Browser touch-event simulation: touch mode detection, D-pad key down/up and
  active-control state: PASS.
- Fresh browser load and render: zero console errors or warnings. Manual
  Canvas2D readback can emit a browser performance warning and is not part of
  normal gameplay.

## NOT TESTED

- Physical Android device, battery and low-end GPU profiling.
- Live network multiplayer/PvP; `NetworkSyncStub` intentionally simulates
  remote peers and is not a server connection.
- Original v0.3.1 2D project regression; the full original project archive
  was not supplied, as recorded in `docs/BASELINE_AUDIT.md`.
- WebGPU; the project uses WebGL2 and Canvas2D fallback.
- A physical browser/device without float color-rendering support was not
  available; the normalized RGBA8 fallback was exercised by forcing the
  unsupported-capability path in the browser.
