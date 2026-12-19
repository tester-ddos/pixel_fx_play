import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(repoRoot, 'ASSET_MANIFEST.json');
const SHARED_PALETTE = [
  '#111827', '#263445', '#3e5962', '#63827a',
  '#a9b58a', '#e5d7a8', '#f4f0d8', '#552e3a',
  '#a94c4c', '#ed8750', '#f6c45b', '#327da0',
  '#58bdba', '#7182b7', '#ad8fd1', '#eff7f0'
];

function fail(message) {
  throw new Error(message);
}

function isRelativeLocal(value) {
  if (typeof value !== 'string' || !value) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) || value.startsWith('/') || value.startsWith('\\')) return false;
  if (!value.startsWith('./')) return false;
  const normalized = path.posix.normalize(value.replaceAll('\\', '/'));
  return !path.posix.isAbsolute(normalized) && !normalized.startsWith('../') && normalized !== '..';
}

function resolveRepoPath(relativePath) {
  const absolute = path.resolve(repoRoot, relativePath);
  if (absolute !== repoRoot && !absolute.startsWith(`${repoRoot}${path.sep}`)) {
    fail(`Path escapes repository: ${relativePath}`);
  }
  return absolute;
}

async function readJson(relativePath) {
  return JSON.parse(await readFile(resolveRepoPath(relativePath), 'utf8'));
}

function readPngSize(buffer) {
  if (buffer.length < 24 || buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    fail('Source is not a valid PNG.');
  }
  if (buffer.subarray(12, 16).toString('ascii') !== 'IHDR') {
    fail('PNG is missing its IHDR chunk.');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (!width || !height) fail('PNG dimensions must be positive.');
  return { width, height };
}

function validateFrameIndices(frameIndices, frameCount, label) {
  if (!Array.isArray(frameIndices)) fail(`${label} must be an array of frame indices.`);
  for (const index of frameIndices) {
    if (!Number.isInteger(index) || index < 0 || index >= frameCount) {
      fail(`${label} contains invalid frame index ${String(index)}.`);
    }
  }
}

function validateCompactSidecar(sidecar, imageSize, assetId) {
  const animations = sidecar.animations;
  if (!animations || typeof animations !== 'object' || Array.isArray(animations)) {
    fail(`Metadata for ${assetId} has no compact animations object.`);
  }
  if (!Object.keys(animations).length) fail(`Metadata for ${assetId} must define at least one animation.`);
  const { frameWidth, frameHeight, frameCount } = sidecar;
  for (const [key, value] of Object.entries({ frameWidth, frameHeight, frameCount })) {
    if (!Number.isInteger(value) || value <= 0) fail(`Metadata for ${assetId} requires a positive integer ${key}.`);
  }
  if (imageSize.width % frameWidth !== 0 || imageSize.height % frameHeight !== 0) {
    fail(`Metadata frame size for ${assetId} does not divide the PNG dimensions evenly.`);
  }
  if (imageSize) {
    if (imageSize.width % frameWidth !== 0 || imageSize.height % frameHeight !== 0) {
      fail(`Metadata frame size for ${assetId} does not divide the PNG dimensions evenly.`);
    }
    const columns = imageSize.width / frameWidth;
    const rows = imageSize.height / frameHeight;
    if (frameCount !== columns * rows) {
      fail(`Metadata for ${assetId} frameCount does not match the PNG frame grid.`);
    }
  }

  for (const [name, animation] of Object.entries(animations)) {
    if (!animation || typeof animation !== 'object' || Array.isArray(animation) ||
        !Array.isArray(animation.frames)) {
      fail(`Animation ${name} for ${assetId} must use a canonical {frames, fps, loop} object.`);
    }
    validateFrameIndices(animation.frames, frameCount, `Animation ${name} for ${assetId}`);
    if (!animation.frames.length) fail(`Animation ${name} for ${assetId} must contain at least one frame.`);
    if (!Number.isFinite(animation.fps) || animation.fps <= 0) {
      fail(`Animation ${name} for ${assetId} requires positive fps.`);
    }
    if (typeof animation.loop !== 'boolean') fail(`Animation ${name} for ${assetId} requires a boolean loop value.`);
  }

  const { x, y } = sidecar.anchor || {};
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) {
    fail(`Metadata for ${assetId} requires a normalized anchor from 0 to 1.`);
  }
  if (!Array.isArray(sidecar.palette) || sidecar.palette.length !== SHARED_PALETTE.length ||
      sidecar.palette.some((color, index) => typeof color !== 'string' || color.toLowerCase() !== SHARED_PALETTE[index].toLowerCase())) {
    fail(`Metadata for ${assetId} does not use the exact shared palette.`);
  }
  if (sidecar.license !== 'project-generated') {
    fail(`Metadata for ${assetId} must retain project-generated provenance.`);
  }
}

async function validateSidecarOnly(sidecar, label) {
  if (!sidecar || typeof sidecar !== 'object' || Array.isArray(sidecar)) {
    fail(`${label} metadata must be a JSON object.`);
  }
  validateCompactSidecar(sidecar, null, label);
}

function resolveSidecarPath(sidecarPath, relativePath) {
  const absolute = path.resolve(path.dirname(resolveRepoPath(sidecarPath)), relativePath);
  if (absolute !== repoRoot && !absolute.startsWith(`${repoRoot}${path.sep}`)) {
    fail(`Sidecar path escapes repository: ${relativePath}`);
  }
  return absolute;
}

async function validateBackgroundLayer(sidecar, assetId, sidecarPath) {
  const layers = sidecar.layers;
  if (!Array.isArray(layers) || !layers.length) {
    fail(`Metadata for ${assetId} requires a non-empty layers array.`);
  }
  for (let index = 0; index < layers.length; index += 1) {
    const layer = layers[index];
    const label = `Background layer ${index} for ${assetId}`;
    if (!layer || typeof layer !== 'object') fail(`${label} must be an object.`);

    const layerPath = layer.src || layer.path;
    if (layer.metadata) {
      if (typeof layer.metadata !== 'string' || !isRelativeLocal(layer.metadata)) {
        fail(`${label} metadata must be a local relative path.`);
      }
      const absolute = resolveSidecarPath(sidecarPath, layer.metadata);
      try {
        await stat(absolute);
      } catch {
        fail(`${label} metadata file does not exist: ${layer.metadata}`);
      }
      const nested = JSON.parse(await readFile(absolute, 'utf8'));
      if (layerPath) {
        if (typeof layerPath !== 'string' || !isRelativeLocal(layerPath)) {
          fail(`${label} src/path must be a local relative path.`);
        }
        const imageAbsolute = resolveSidecarPath(sidecarPath, layerPath);
        const imageBuffer = await readFile(imageAbsolute);
        validateCompactSidecar(nested, readPngSize(imageBuffer), label);
      } else {
        await validateSidecarOnly(nested, label);
      }
      continue;
    }

    if (layerPath) {
      if (typeof layerPath !== 'string' || !isRelativeLocal(layerPath)) {
        fail(`${label} src/path must be a local relative path.`);
      }
      const absolute = resolveSidecarPath(sidecarPath, layerPath);
      let png;
      try {
        png = await readFile(absolute);
      } catch {
        fail(`${label} src/path file does not exist: ${layerPath}`);
      }
      const imageSize = readPngSize(png);
      if (layer.width !== undefined && (!Number.isInteger(layer.width) || layer.width !== imageSize.width)) {
        fail(`${label} width does not match the PNG width.`);
      }
      if (layer.height !== undefined && (!Number.isInteger(layer.height) || layer.height !== imageSize.height)) {
        fail(`${label} height does not match the PNG height.`);
      }
      await validateLayerShape(layer, imageSize, label);
    } else {
      await validateLayerShape(layer, null, label);
    }
  }
}

async function validateLayerShape(layer, imageSize, label) {
  if (layer.frameWidth !== undefined || layer.frameCount !== undefined || layer.animations !== undefined) {
    if (!Number.isInteger(layer.frameWidth) || layer.frameWidth <= 0) {
      fail(`${label} requires a positive integer frameWidth.`);
    }
    if (!Number.isInteger(layer.frameCount) || layer.frameCount <= 0) {
      fail(`${label} requires a positive integer frameCount.`);
    }
    if (imageSize) {
      if (layer.frameWidth > imageSize.width) {
        fail(`${label} frame size exceeds the PNG dimensions.`);
      }
      if (layer.frameHeight !== undefined && (!Number.isInteger(layer.frameHeight) || layer.frameHeight <= 0 || layer.frameHeight > imageSize.height)) {
        fail(`${label} frameHeight is invalid or exceeds the PNG height.`);
      }
      const gridRows = Number.isInteger(layer.frameHeight) && layer.frameHeight > 0
        ? Math.floor(imageSize.height / layer.frameHeight)
        : 1;
      const gridCells = Math.floor(imageSize.width / layer.frameWidth) * gridRows;
      if (layer.frameCount > gridCells) {
        fail(`${label} frameCount exceeds available grid cells.`);
      }
    }
    if (layer.animations !== undefined) {
      if (!layer.animations || typeof layer.animations !== 'object' || Array.isArray(layer.animations)) {
        fail(`${label} animations must be an object.`);
      }
      for (const [name, indices] of Object.entries(layer.animations)) {
        validateFrameIndices(indices, layer.frameCount, `${label} animation ${name}`);
      }
    }
  }

  if (layer.anchor !== undefined) {
    const anchor = layer.anchor;
    const x = Number(Array.isArray(anchor) ? anchor[0] : anchor.x);
    const y = Number(Array.isArray(anchor) ? anchor[1] : anchor.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0) {
      fail(`${label} has an invalid anchor.`);
    }
  }
}

async function validateAsset(asset, index) {
  if (!asset || typeof asset !== 'object') fail(`assets[${index}] must be an object.`);
  for (const key of ['id', 'src', 'metadata', 'license']) {
    if (typeof asset[key] !== 'string' || !asset[key].trim()) {
      fail(`assets[${index}] requires a non-empty string ${key}.`);
    }
  }
  if (!isRelativeLocal(asset.src) || !isRelativeLocal(asset.metadata)) {
    fail(`assets[${index}] src and metadata must be local relative paths.`);
  }

  const srcAbsolute = resolveRepoPath(asset.src);
  const metadataAbsolute = resolveRepoPath(asset.metadata);
  for (const [label, absolute] of [['src', srcAbsolute], ['metadata', metadataAbsolute]]) {
    try {
      await stat(absolute);
    } catch {
      fail(`assets[${index}] ${label} file does not exist: ${asset[label]}`);
    }
  }

  const png = await readFile(srcAbsolute);
  const imageSize = readPngSize(png);
  const sidecar = await readJson(asset.metadata);
  if (!sidecar || typeof sidecar !== 'object') fail(`Metadata for ${asset.id} must be a JSON object.`);

  if (Array.isArray(sidecar.layers)) {
    await validateBackgroundLayer(sidecar, asset.id, asset.metadata);
  } else {
    validateCompactSidecar(sidecar, imageSize, asset.id);
  }
}

let manifest;
try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
} catch (error) {
  if (error.code === 'ENOENT') fail('Required ASSET_MANIFEST.json is missing.');
  fail(`Could not parse ASSET_MANIFEST.json: ${error.message}`);
}

if (!manifest || typeof manifest !== 'object' || manifest.version !== 1) {
  fail('ASSET_MANIFEST.json must be an object with version: 1.');
}
if (!Array.isArray(manifest.assets)) fail('ASSET_MANIFEST.json assets must be an array.');

const ids = new Set();
for (let index = 0; index < manifest.assets.length; index += 1) {
  const asset = manifest.assets[index];
  await validateAsset(asset, index);
  if (ids.has(asset.id)) fail(`Duplicate asset id: ${asset.id}`);
  ids.add(asset.id);
}

console.log(`[validate-assets] Validated ${manifest.assets.length} asset(s).`);
