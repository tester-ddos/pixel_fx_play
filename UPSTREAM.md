# PixelFX upstream provenance

- Repository: https://github.com/patch-gg/pixelfx
- Supplied upstream archive: `pixelfx-main.zip`
- Supplied archive SHA-256: `930c7c16d8a1a6c431324179654777ce9a83aeb6204b9868d2b63458e79ce241`
- Package version observed in its `package.json`: `0.3.1`
- License: MIT (`vendor/pixelfx/LICENSE`)
- Upstream commit reference: `5294518ce7c72e48b6100a744596e0acf57f2826`
- Commit page: https://github.com/patch-gg/pixelfx/commit/5294518ce7c72e48b6100a744596e0acf57f2826

The uploaded upstream ZIP contains no `.git` directory or embedded commit metadata. The SHA above is the upstream commit reference independently opened on GitHub, and the supplied `0.3.1` snapshot includes the README change introduced by that commit. The archive itself cannot prove that every vendored byte is identical to that commit; do not treat it as a cryptographic source-tree verification.

Integration deliberately vendors only:
- all upstream `src/core/*.js` modules (the core index re-exports these modules);
- selected effect modules and their category `_lib.js` helpers;
- upstream `LICENSE`, `NOTICE.md`, and the minimum `tools/render.mjs` + `tools/lib/{fxlib,png}.mjs` export path.
- project-side `tools/export-pixelfx-layer.mjs` for exporting a single transparent draw pass when an effect also paints a full-screen backdrop.

No upstream npm dependency is required for the browser runtime. Node.js 18+ is required for the vendored sheet exporter.
