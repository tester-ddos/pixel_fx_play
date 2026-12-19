# Elemental Chronicles baseline audit

## Status

**The original v0.3.1 2D baseline is unavailable.** A separate playable 2.5D
skeleton was later supplied, integrated and launched; it is not the original
2D source and is not represented as a restoration of that game.

## Sources inspected

- At the initial audit, the available original-game archives were
  `elemental_chronicles-pixelfx-patch.zip` and
  `elemental_chronicles-pixelfx-patch-1.zip`. Both have SHA-256
  `01b2d4d161ccd8c55bf6f8be7436ca208f0d3568555c34ce48b4eb888f205461`.
- A later `elemental-chronicles-vulkan-skeleton.zip` has SHA-256
  `ad3c5db5326a840ba293ac2207de9e97aabad8ae81653bfad029a8bd624fe06d`. It
  contains an HTML entry point and a complete set of 2.5D starter modules, but
  its own README calls it a skeleton; it does not contain the original game's
  assets or 2D source.
- The archive's `PATCH_MANIFEST.md` explicitly says it is a patch, not a
  replacement project, and instructs applying it to an existing
  `elemental_chronicles-release-v0.3.0` project.
- The Git repository has only commit `65b5631` (`Initial commit`) and one
  tracked file, `README.md`. The remote exposes only `main` at that commit.

## What the archive contains

The archive includes a partial set of project files, including
`src/main.js`, `src/scenes/GameScene.js`, `src/engine/AssetManager.js`,
`src/input/TouchControls.js`, and `src/engine/PixelFXManager.js`, plus vendored
PixelFX modules, exports, previews, tests, and documentation.

Its patched `main.js` imports existing game modules that are absent from both
the archive and the repository, including `config/GameConfig.js`,
`engine/Renderer.js`, `engine/GameLoop.js`, `engine/Camera.js`,
`input/InputManager.js`, `world/WorldManager.js`, `scenes/MainMenuScene.js`,
`scenes/InstanceScene.js`, and `player/Player.js`. The archive also does not
contain `index.html`, so its declared game entry point cannot be launched from
the supplied files.

## Requested baseline components

| Component | Finding |
|---|---|
| Game entry point | Not available; the patch mentions `index.html`, but does not include it. |
| Main loop and renderer | Referenced by the patched bootstrap, but their source is absent. |
| Camera and player controller | Referenced by `GameScene`, but their source is absent. |
| Entities, NPCs, world and maps | `WorldManager` is referenced; its source and map data are absent. |
| Inventory and interactions | Some resource-interaction calls appear in the patch's `GameScene`; the underlying systems are absent and cannot be verified. |
| UI and scene management | Patched scene calls reference UI and scene modules not included in the archive. |
| Asset loading | A patched `AssetManager.js` is present, but it imports missing `config/GameConfig.js`; the original manifest and base assets are absent. |
| PixelFX patch | Present as a partial integration patch with vendored upstream files and previews. It is not the original game. |

## Baseline execution and preservation

- **Original v0.3.1 2D launch:** NOT TESTED — no complete original game entry
  point or dependency set is available.
- **Supplied 2.5D skeleton launch:** PASS after PixelFX and gameplay fixes;
  results are recorded in `TEST_RESULTS.md`.
- **Existing working features and bugs:** NOT AUDITABLE — the required
  implementations and assets are missing.
- **Recoverable original version:** the uploaded patch archives remain
  unchanged. No files were overlaid onto the repository.

The earlier PixelFX smoke test against the patch-only extraction failed at
module resolution because `src/config/GameConfig.js` was missing. The later
2.5D skeleton includes that config and passed the integrated test suites; this
does not convert the patch into the missing original source.

## Required input to continue

Provide the complete original 2D game ZIP or push its full source tree to the
repository. It must include the actual HTML entry point, imported engine and
gameplay modules, and required assets. Once available, establish and run that
baseline before modifying renderer, player, world, or gameplay code.
