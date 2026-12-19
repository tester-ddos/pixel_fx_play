# Changelog

## 2.0.0 — 2.5D playable slice

- Added WebGL2 instanced quad rendering, post-process output, pixel UI overlay
  and Canvas2D fallback.
- Replaced the bright-pixel bloom approximation with a half-resolution
  bright-pass, separable Gaussian blur and ACES tone-mapping composite, using
  RGBA16F intermediates when supported with a verified RGBA8 fallback.
- Kept the network stub explicitly disconnected with no fake peer fixtures or
  chat transport; arena PvP remains a local bot encounter.
- Connected the existing GameLoop to the retained PixelFX manager, with back
  and front effect surfaces, quality budgets, ambient effects and interaction
  feedback.
- Implemented 2.5D player movement, running/jump, depth-lane collisions,
  camera follow, combat, NPC interaction, gathering, crafting, fishing,
  quests, dungeon floors, a local PvP bot and inventory persistence.
- Added touch controls and a browser smoke test suite.
- Added local validated JSON save import/export, lifecycle/event autosaves,
  and a reachable save-controls UI.
- Added project-generated sprite, tileset, prop, icon and parallax sheets with
  a manifest-backed atlas validation workflow.

## Scope note

This workspace was assembled from the uploaded 2.5D skeleton and PixelFX
patch. The full original 2D project was not included in the available ZIPs;
see `docs/BASELINE_AUDIT.md`.
