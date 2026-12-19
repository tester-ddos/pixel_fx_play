# Phase 0 — Asset and Requirement Sync Contract

**Status: RELEASE GATE — Agents 1–4 must align to this document before changing
assets or integration.** This is the phase-0 read-only audit; it makes no asset,
source, test, workflow, manifest, or Git-history changes. Only this contract is
created by this audit.

## Audit findings

- The inline references were visually analyzed: a hooded traveler with dark
  1–2 px outlines, an indigo/blue cloak, warm skin/leather, and gold staff or
  magic; plus four richly detailed, grid-aligned regions (green forest/earth
  path, cracked basalt/lava, sandy shore/water/dock, and riveted metal/purple
  crystals). The shown traveler poses include idle, walk, attack, and cast.
  The inline previews do not establish original source pixel dimensions.
- Neither `assets/_references/traveler_ref.png` nor
  `assets/_references/tileset_4elements_ref.png` exists in the checkout. The
  references were analyzed inline but cannot be preserved as repository files;
  do not fabricate or copy unavailable bytes. No image-generation MCP was
  exposed in this session. The original 2D source archive was not supplied;
  no source archive was found in the repository. `assets/audio/` contains
  only `.gitkeep`.
- Existing art is useful as a low-detail playable placeholder, not a finished
  match to the references. The traveler sheet is a 32×32, 24-frame, one-row
  set of compact blue/gold figures; it does not read clearly as the reference's
  hooded, staff-bearing hero or its more expressive poses. NPC/enemy art is
  similarly small and sparse. The four tilesets are only eight 16×16 frames
  each on a single row. `tileset_wood.png` reads as a metallic/striped platform
  rather than forest earth; fire has a narrow lava strip but not detailed
  cracked basalt; water lacks a developed sand/shore/dock; metal lacks the
  reference's richly detailed rivets and clear purple crystals. Their pixels
  register on a 16 px grid, but the variety/detail and environment composition
  are incomplete. Existing backgrounds are clean, sparse geometric silhouettes
  and are not the detailed reference environments.
- The supplied visual description is the basis for art comparison; no source
  pixel dimensions are inferred from the large inline preview. Existing
  generated frame sizes below are measured from PNGs and metadata.
- Root `ASSET_MANIFEST.json` is version 1 with 25 `{id, src, metadata,
  license}` entries. All 25 referenced files exist; paths already begin `./`.
  It is compatible with `SpriteAtlasLoader` and `tools/validate-assets.mjs`;
  there is no blocking manifest-schema mismatch. All current sidecars carry
  the same 16-color palette and normalized anchors. `license:
  "project-generated"` records provenance only: it is **not** a license grant
  and does not imply CC0/public domain (see `ASSET_LICENSES.md`).
- The manifest's generated groups are characters, NPCs, enemies, tilesets,
  backgrounds, props, and UI icons. Existing `assets/effects/pixelfx-preview/`
  images and `assets/effects/pixelfx-sheets/weather/fireflies/` sheet/metadata
  remain outside this 25-entry manifest; `assets/sprites/` has only
  `.gitkeep`. Do not silently fold vendored/PixelFX effects into this generated
  art set or alter their separate provenance.
- `SpriteAtlasLoader` validates frame geometry, anchor bounds, palette shape,
  and animation frames. It accepts both `{frames, fps, loop}` animation objects
  and legacy frame arrays (silently defaulting those arrays to `fps: 1`,
  `loop: true`). Canonical output must use objects. `CommandBuffer.drawSprite`
  uses the normalized anchor and supports horizontal `flipX`; `Player25D`
  flips left-facing frames. Characters use centered-bottom-ish anchors; tiles,
  props, and icons use bottom-center; backgrounds use top-left.
- `GameScene` resolves the manifest IDs and uses sprite fallbacks. However, it
  draws just the first two `ground` tileset frames, stretches 16×16 cells to
  24×18, and does not use the other tile categories to compose the terrain.
  It draws one far and one near 480×270 image per biome position rather than
  repeating copies to tile the viewport as the camera moves. PNG inspection
  confirms the current eight far/near background pairs have matching left and
  right edge pixels on every row; far images are opaque RGB and near images
  are RGBA with transparent pixels. Seamless source edges are good, but do not
  by themselves establish correct repeated runtime coverage.
- Save behavior is local-first: `SaveSystem` uses `localStorage`, JSON
  import/export, validation, periodic/unload/visibility saves; it has no
  backend. `NetworkSyncStub` explicitly remains offline (`connected: false`,
  `localOnly: true`, no remote players, no chat transport). Preserve that
  no-backend boundary. Main/index glue is incomplete: `index.html` has an
  empty `#save-controls`, but `main.js` does not import or mount
  `SaveControls`; the UI's local import/export functions are therefore
  inaccessible. `SaveSystem` is constructed without `events`, so its event
  save subscriptions are not connected (the app does have periodic and unload
  saves).
- `package.json` exposes only `npm run check`. The Pages workflow runs syntax
  checks, `npm run check`, and `node tools/validate-assets.mjs`; it triggers on
  pushes to `main` and `workflow_dispatch` only. `.nojekyll` is present.
  GitHub currently reports Pages `build_type: legacy`, source `main` at `/`,
  status `built`—not Actions mode, despite the checked-in Actions deploy
  workflow. Thus the repository Pages setting and workflow are not yet in sync.
- Phase-0 verification on 2026-12-19: `npm run check`,
  `node tests/sprite-atlas-smoke.mjs`, `node tests/save-offline-smoke.mjs`,
  `node tests/pixelfx-smoke.mjs`, and `node tools/validate-assets.mjs` all
  passed; validator reports 25 assets. No test failure was observed. The
  standalone smoke tests are not separate npm scripts. `TEST_RESULTS.md`
  contains stale network wording (it says the stub simulates peers/chat;
  current code/tests require no fake remote peers) and must be reconciled in a
  later documentation pass.

## Canonical contract

### Manifest and sidecar schema

Keep the existing root schema and IDs. Each manifest entry remains
`{ "id": "...", "src": "./assets/...", "metadata": "./assets/....json",
"license": "project-generated" }`. Do not add a required manifest field or
change its version without a separate approved compatibility change. PNG and
sidecar paths are repository-relative, start with `./`, and are case-sensitive.
Any relative paths within a sidecar also start with `./` and resolve relative
to that sidecar.

Each manifest-referenced sprite sidecar uses this canonical shape (additional
asset-specific fields such as `parallaxSpeed` and `horizontalLoop` are allowed):

```json
{
  "frameWidth": 32,
  "frameHeight": 32,
  "frameCount": 1,
  "animations": {
    "idle": { "frames": [0], "fps": 5, "loop": true }
  },
  "anchor": { "x": 0.5, "y": 0.9 },
  "palette": [
    "#111827", "#263445", "#3e5962", "#63827a",
    "#a9b58a", "#e5d7a8", "#f4f0d8", "#552e3a",
    "#a94c4c", "#ed8750", "#f6c45b", "#327da0",
    "#58bdba", "#7182b7", "#ad8fd1", "#eff7f0"
  ],
  "license": "project-generated"
}
```

Frames are zero-based, row-major, with the current sheets arranged left to
right on one row. Every animation's frame list is explicit and ordered; `fps`
is positive and `loop` is a boolean. Anchor coordinates are normalized to the
frame (`0..1`), not pixels. Use the exact shared palette above for these
deliverables. Keep `license: "project-generated"` as provenance metadata; do
not describe it as a license or as permission to redistribute.

### Exact current manifest deliverables and frame contract

The paths below are the stable manifest paths; each row is one manifest ID and
its exact PNG/JSON pair. Preserve IDs and frame orders when replacing or
refining art. The listed frame geometry is the current agreed baseline; any
proposed change to it requires updating consumers and tests together, after
approval.

| Stable ID | PNG / metadata | Frame geometry and current order |
|---|---|---|
| `player.traveler` | `./assets/characters/traveler_sheet.png` / `./assets/characters/traveler_sheet.json` | 32×32 ×24; idle 0–3, walk 4–9, jump 10–11, attack 12–17, skill 18–21, fish 22–23; each currently 5 fps, looping |
| `npc.elder_sol` | `./assets/npcs/npc_elder_sol.png` / `./assets/npcs/npc_elder_sol.json` | 32×32 ×4; idle 0–3, 5 fps, looping |
| `npc.smith_vulcan` | `./assets/npcs/npc_smith_vulcan.png` / `./assets/npcs/npc_smith_vulcan.json` | 32×32 ×4; idle 0–3, 5 fps, looping |
| `npc.fisher_kai` | `./assets/npcs/npc_fisher_kai.png` / `./assets/npcs/npc_fisher_kai.json` | 32×32 ×4; idle 0–3, 5 fps, looping |
| `npc.arena_lyra` | `./assets/npcs/npc_arena_lyra.png` / `./assets/npcs/npc_arena_lyra.json` | 32×32 ×4; idle 0–3, 5 fps, looping |
| `enemy.slime_wood` | `./assets/enemies/slime_wood.png` / `./assets/enemies/slime_wood.json` | 32×32 ×1; idle [0], 5 fps, looping |
| `enemy.fire_spirit` | `./assets/enemies/fire_spirit.png` / `./assets/enemies/fire_spirit.json` | 32×32 ×1; idle [0], 5 fps, looping |
| `enemy.lightning_golem` | `./assets/enemies/lightning_golem.png` / `./assets/enemies/lightning_golem.json` | 48×48 ×1; idle [0], 5 fps, looping |
| `enemy.pvp_shadow_duelist` | `./assets/enemies/pvp_shadow_duelist.png` / `./assets/enemies/pvp_shadow_duelist.json` | 48×48 ×1; idle [0], 5 fps, looping |
| `enemy.void_overlord_boss` | `./assets/enemies/void_overlord_boss.png` / `./assets/enemies/void_overlord_boss.json` | 64×64 ×1; idle [0], 5 fps, looping |
| `tileset.wood` | `./assets/tilesets/tileset_wood.png` / `./assets/tilesets/tileset_wood.json` | 16×16 ×8; ground [0,1], wall [2,3], detail [4,5], feature [6,7] |
| `tileset.fire` | `./assets/tilesets/tileset_fire.png` / `./assets/tilesets/tileset_fire.json` | 16×16 ×8; ground [0,1], wall [2,3], detail [4,5], feature [6,7] |
| `tileset.water` | `./assets/tilesets/tileset_water.png` / `./assets/tilesets/tileset_water.json` | 16×16 ×8; ground [0,1], wall [2,3], detail [4,5], feature [6,7] |
| `tileset.metal` | `./assets/tilesets/tileset_metal.png` / `./assets/tilesets/tileset_metal.json` | 16×16 ×8; ground [0,1], wall [2,3], detail [4,5], feature [6,7] |
| `background.wood.far` | `./assets/backgrounds/background_wood_far.png` / `./assets/backgrounds/background_wood_far.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.18` |
| `background.wood.near` | `./assets/backgrounds/background_wood_near.png` / `./assets/backgrounds/background_wood_near.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.42` |
| `background.fire.far` | `./assets/backgrounds/background_fire_far.png` / `./assets/backgrounds/background_fire_far.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.18` |
| `background.fire.near` | `./assets/backgrounds/background_fire_near.png` / `./assets/backgrounds/background_fire_near.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.42` |
| `background.water.far` | `./assets/backgrounds/background_water_far.png` / `./assets/backgrounds/background_water_far.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.18` |
| `background.water.near` | `./assets/backgrounds/background_water_near.png` / `./assets/backgrounds/background_water_near.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.42` |
| `background.metal.far` | `./assets/backgrounds/background_metal_far.png` / `./assets/backgrounds/background_metal_far.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.18` |
| `background.metal.near` | `./assets/backgrounds/background_metal_near.png` / `./assets/backgrounds/background_metal_near.json` | 480×270 ×1; idle [0], 1 fps, looping; `parallaxSpeed: 0.42` |
| `props.resources` | `./assets/props/resources_sheet.png` / `./assets/props/resources_sheet.json` | 32×32 ×6; tree_intact 0, tree_depleted 1, ore_intact 2, ore_depleted 3, elemental_rock_intact 4, elemental_rock_depleted 5 |
| `props.gates` | `./assets/props/gates_sheet.png` / `./assets/props/gates_sheet.json` | 48×64 ×2; dungeon_gate 0, server_boss_gate 1 |
| `ui.icons` | `./assets/ui/icons_sheet.png` / `./assets/ui/icons_sheet.json` | 16×16 ×15; fish 0–3, materials 4–8, health_potion 9, elemental_badges 10–13, emote 14 |

For the listed static prop and icon animations, use explicit canonical objects
with the current default semantics of `fps: 1`, `loop: true`; no compact arrays
remain in canonical sidecars.

### Pixels, tiling, and draw behavior

- Deliver crisp pixel art on the declared frame grid. Avoid filtered scaling,
  fractional frame boundaries, stray pixels between frames, and edge bleed.
  Keep the traveler visually legible at native size, with a coherent 1–2 px
  dark outline, readable hood/cloak/skin/leather, gold staff/magic accents,
  and distinct idle, walk, attack, and cast/skill poses in the agreed order.
- Character, NPC, enemy, prop, and icon PNGs use straight-alpha RGBA:
  transparent pixels outside silhouettes, no matte/fringe, and binary alpha
  for crisp pixel edges. Do not add a filled background to these sheets.
  Background far layers are fully opaque; near layers are RGBA overlays with
  binary alpha and transparent sky/empty regions. Tileset alpha is deliberate
  only where a tile is an overlay; otherwise use opaque tile pixels. Preserve
  color alpha as 255 for visible art; do not use premultiplied-alpha pixels.
- Each far and near background layer must loop horizontally without a visible
  seam: first and last columns must agree row-by-row (or provide an explicitly
  documented overlap-safe seamless construction). Keep far speed below near
  speed (`0.18` / `0.42` baseline), preserve their separate depth/order, and
  ensure each layer repeats enough copies to cover the viewport throughout
  camera movement. Near silhouettes must not accidentally occlude the hero or
  read as a second opaque background.
- Honor `anchor` as a normalized origin. Characters use centered x and a
  near-bottom y anchor; props use bottom-center; full-screen backgrounds use
  top-left. Draw left-facing characters with horizontal flip only when the
  art is valid mirrored; do not reverse animation frame order or move the
  world anchor when flipping. Keep frame UVs and destination rectangles aligned
  to integer pixels; use nearest-neighbor sampling. Do not stretch 16×16 tiles
  non-uniformly.

### Runtime, persistence, and release rules

- Local-First, no-backend: no remote persistence, network service, telemetry,
  or implied multiplayer transport. `NetworkSyncStub` stays explicitly
  disconnected/local-only. Saves stay in browser storage and local JSON
  import/export; validate imported data and report errors without network calls.
- Keep save/load/import/export UI reachable from the page. App wiring must
  mount `SaveControls` to the existing `#save-controls` and connect save events
  if event-driven saves are claimed; periodic and unload saves must continue.
- Preserve the manifest v1 schema and all stable IDs. The build gate must run
  syntax, `npm run check`, asset validation, and focused atlas/save tests.
  Do not call incomplete mock visuals “finished”; report reference gaps and
  runtime behavior honestly. Do not declare release-ready until this contract
  and its follow-ups are satisfied.

## Required normalization actions (no files changed in phase 0)

1. Convert compact animation arrays in
   `assets/tilesets/tileset_{wood,fire,water,metal}.json`,
   `assets/props/{resources_sheet,gates_sheet}.json`, and
   `assets/ui/icons_sheet.json` to explicit `{frames, fps: 1, loop: true}`
   objects; preserve all indices and names in the table.
2. Keep the four `assets/backgrounds/background_{wood,fire,water,metal}.json`
   layer-group files distinct from the per-image sidecars in the manifest.
   They are not manifest entries and currently do not feed `getBackground`;
   either document them as authoring-only or add an approved, tested loader
   integration. If retained as path-bearing metadata, prefix internal paths
   with `./`. Do not map them into the manifest without compatibility tests.
3. Keep all manifest `src` and `metadata` paths relative with `./`; validate
   new sidecar references and dimensions. No root manifest change is currently
   required.
4. Replace/refine art to meet the inline visual targets while holding the
   frame geometry, ID, animation order, palette, and alpha contract unless an
   explicit migration is approved.
5. After release-gate approval, complete backgrounds' repeated draw coverage,
   compose tiles from the full tile categories without distortion, wire
   `SaveControls` and event persistence, reconcile `TEST_RESULTS.md`, and
   synchronize GitHub Pages mode with the Actions workflow. The workflow's
   push trigger currently covers only `main`; any additional branch triggers
   require an approved workflow change.

## Agent 1–4 synchronization and required follow-up

| Agent | Assigned scope | Required message / follow-up |
|---|---|---|
| **Agent 1 — Character art** | `assets/characters/**`, `assets/npcs/**`, `assets/enemies/**` | Match the inline hooded-traveler style and readable poses; preserve IDs, frame grids/order, shared palette, anchors, alpha, and canonical animation objects. Report owned files and visual/frame validation. |
| **Agent 2 — Environment art** | `assets/tilesets/**`, `assets/backgrounds/**`, `assets/props/**`, `assets/ui/**` | Deliver detailed, coherent forest/lava/shore/metal-crystal environments, including seamless parallax layers. Preserve IDs, frame order, palette, anchors, and alpha; normalize owned metadata and report grid, seam, and visual checks. |
| **Agent 3 — Graphics/rendering** | `src/graphics/SpriteAtlasLoader.js`, `src/graphics/vulkan/CommandBuffer.js`, `src/graphics/vulkan/ShaderLibrary.js`, `src/graphics/vulkan/RenderGraph.js`, `src/scenes/GameScene.js`, `src/entities/Player25D.js`, `src/entities/Enemy25D.js`, `src/ui/HUD.js` | Integrate the agreed sprite schema into actual game rendering; verify animation selection, UVs, anchors, flipping, and tile/background coverage. Preserve existing PixelFX behavior. May run existing tests and report rendering results, but must not edit test files. |
| **Agent 4 — Local-First, QA, release** | `src/data/SaveSystem.js`, `src/systems/NetworkSyncStub.js`, `src/ui/SaveControls.js`, `src/main.js`, `index.html`, `ASSET_MANIFEST.json`, `tests/**`, `tools/**`, `package.json`, `.github/workflows/**`, `.nojekyll`, `README.md`, `TEST_RESULTS.md`, `ASSET_LICENSES.md`, `CHANGELOG.md`, `PIXELFX_USAGE.md`, `THIRD_PARTY_NOTICES.md`, `UPSTREAM.md`, `docs/**` | Keep saves local and validated; keep networking explicitly stubbed; wire reachable save UI. Own every test file, tool, package script, manifest, and release document; own QA, Pages/CI/docs alignment, and report test results, current Pages mode, and workflow triggers. |

**Release gate:** no Agent 1–4 changes any file until the parent relays this
final contract. No integration or corrective work is authorized by this
phase-0 audit.
