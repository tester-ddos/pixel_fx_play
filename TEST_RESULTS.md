# Test results

## PASS

- `npm run check`: combined gameplay, offline-save, sprite-atlas and PixelFX
  smoke suites. Gameplay coverage includes localStorage save/restore,
  three-hit combat, stamina skills and elemental reaction, quest progression,
  weapon crafting, fishing reward, dungeon floor progression, world-boss gate,
  PvP rank, player movement/collision, camera follow, depth sorting, graphics
  preset budgets, PixelFX rendering, and an explicitly offline network stub
  with no remote players.
- `node tests/save-offline-smoke.mjs`: 15-second autosave, event and lifecycle
  saves, local import/export, malformed-save rejection, and no-network stub
  checks.
- `node tests/sprite-atlas-smoke.mjs`: manifest loading, sprite metadata,
  animation frames, UVs and horizontal flip checks.
- `node tools/validate-assets.mjs`: root manifest entries, local asset files,
  PNG dimensions and sidecar geometry/animation validation.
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
- Browser gameplay checks: movement, camera follow, basic attack, inventory
  open/close, resource gathering and fishing reward: PASS.
- Browser fallback simulation: Canvas2D fallback initialized and rendered test
  world pixels plus UI overlay: PASS.
- `node tests/touch-controls-smoke.mjs`: analog joystick range/dead zone,
  normalized diagonals, multitouch, pointer cancellation, action buttons and
  player movement vector: PASS.
- Browser menu flow: information, audio/effects settings, Kael/Mira selection,
  persisted character choice, female atlas sprite visible in gameplay, and
  named NPC dialogue: PASS.
- Responsive viewport checks at 844×390 and 390×844: landscape fills the
  viewport without a bordered canvas; portrait shows the rotate-device prompt.
  Touch joystick output moved the game character in-browser: PASS.
- Fresh browser load and render: zero console errors or warnings. Manual
  Canvas2D readback can emit a browser performance warning and is not part of
  normal gameplay.

## NOT TESTED

- Physical Android device, battery and low-end GPU profiling.
- Physical Android fullscreen/orientation-lock behavior; the browser request is
  initiated from the Play gesture and portrait fallback is implemented, but
  device-specific permission behavior remains unverified.
- Online multiplayer/shared-world play is not implemented. `NetworkSyncStub`
  remains disconnected with no peers or transport; arena PvP uses a local bot.
- Original v0.3.1 2D project regression; the full original project archive
  was not supplied, as recorded in `docs/BASELINE_AUDIT.md`.
- WebGPU; the project uses WebGL2 and Canvas2D fallback.
- A physical browser/device without float color-rendering support was not
  available; the normalized RGBA8 fallback was exercised by forcing the
  unsupported-capability path in the browser.

## Release deployment note

The Pages workflow deploys on pushes to `main` and `workflow_dispatch`, with
read-only contents access plus the Pages deploy and OIDC permissions. GitHub
Pages was last reported in legacy branch mode; switch Pages source to GitHub
Actions after the workflow is merged and ready. This project does not change
remote repository settings.
