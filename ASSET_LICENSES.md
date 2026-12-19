# Asset licenses

## Project-created art and generated PNG sheets

The project-created pixel art assembled from palette quads and code in this
repository, and the newly generated PNG sprite/background/tileset sheets, are
project-created assets. The PNG sheets were generated offline with local
tools, including Pillow and Python's standard-library PNG encoding, and used
no third-party art input. These assets are not claimed to be CC0 or public
domain.
The additional `wayfarer_female.png` sprite sheet is generated
deterministically by `tools/generate_wayfarer_female.py` using Python's
standard library and the project's existing 16-color palette.

The repository's existing project license, if and where declared, continues to
cover project-created source and integration code. Procedural art whose
license is not separately declared should be considered unspecified rather
than public-domain or CC0. The same applies to the generated PNG sheets unless
a separate project asset license is explicitly recorded.
The manifest value `license: "project-generated"` records provenance; it is
not itself a license grant or a permission to redistribute.

## Vendored PixelFX

The `vendor/pixelfx/` integration is upstream PixelFX 0.3.1, licensed MIT.
See `vendor/pixelfx/LICENSE`, `vendor/pixelfx/NOTICE.md`,
`THIRD_PARTY_NOTICES.md`, and `UPSTREAM.md`. The upstream MIT license and
notices are preserved; this project does not add or imply a CC0 claim to
PixelFX assets or source.
