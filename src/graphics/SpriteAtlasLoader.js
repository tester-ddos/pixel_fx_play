const DEFAULT_MANIFEST = './ASSET_MANIFEST.json';
const DEFAULT_MAX_ATLAS_SIZE = 4096;

function isInteger(value) {
  return Number.isInteger(value);
}

export function validateSpriteMetadata(metadata, imageWidth, imageHeight, assetId = 'unknown') {
  const fail = (message) => { throw new Error(`Sprite "${assetId}": ${message}`); };
  if (!metadata || typeof metadata !== 'object') fail('metadata must be an object.');
  const { frameWidth, frameHeight, frameCount, animations, anchor, palette, license } = metadata;
  if (!isInteger(frameWidth) || frameWidth <= 0 || !isInteger(frameHeight) || frameHeight <= 0) {
    fail('frameWidth and frameHeight must be positive integers.');
  }
  if (!isInteger(frameCount) || frameCount <= 0) fail('frameCount must be a positive integer.');
  if (typeof license !== 'string' || !license.trim()) fail('license must be a non-empty string.');
  if (!Number.isFinite(imageWidth) || !Number.isFinite(imageHeight) || imageWidth <= 0 || imageHeight <= 0) {
    fail('image dimensions must be positive.');
  }
  const columns = Math.floor(imageWidth / frameWidth);
  const rows = Math.floor(imageHeight / frameHeight);
  if (columns * rows < frameCount) fail(`frameCount ${frameCount} exceeds the ${columns * rows} frames in the image.`);
  if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)
      || anchor.x < 0 || anchor.x > 1 || anchor.y < 0 || anchor.y > 1) {
    fail('anchor.x and anchor.y must be between 0 and 1.');
  }
  if (!Array.isArray(palette) || palette.some((color) => typeof color !== 'string' || !/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(color))) {
    fail('palette must contain hexadecimal colors.');
  }
  if (!animations || typeof animations !== 'object' || Array.isArray(animations)) fail('animations must be an object.');
  const normalizedAnimations = {};
  for (const [name, value] of Object.entries(animations)) {
    const animation = Array.isArray(value) ? { frames: value, fps: 1, loop: true } : value;
    if (!animation || !Array.isArray(animation.frames) || animation.frames.length === 0) {
      fail(`animation "${name}" must contain at least one frame.`);
    }
    if (!Number.isFinite(animation.fps) || animation.fps <= 0 || typeof animation.loop !== 'boolean') {
      fail(`animation "${name}" requires a positive fps and boolean loop.`);
    }
    for (const index of animation.frames) {
      if (!isInteger(index) || index < 0 || index >= frameCount) {
        fail(`animation "${name}" references invalid frame ${index}.`);
      }
    }
    normalizedAnimations[name] = animation;
  }
  return { ...metadata, columns, rows, animations: normalizedAnimations };
}

export function getSpriteFrame(sprite, animationName = null, timeSeconds = 0, explicitFrame = null) {
  if (!sprite) return null;
  const { metadata } = sprite;
  const animation = animationName ? metadata.animations?.[animationName] : null;
  let frameIndex = Number.isInteger(explicitFrame) ? explicitFrame : 0;
  if (animation) {
    const position = Math.max(0, timeSeconds) * animation.fps;
    const frameOffset = animation.loop
      ? Math.floor(position) % animation.frames.length
      : Math.min(animation.frames.length - 1, Math.floor(position));
    frameIndex = animation.frames[frameOffset];
  }
  if (frameIndex < 0 || frameIndex >= metadata.frameCount) return null;
  const col = frameIndex % metadata.columns;
  const row = Math.floor(frameIndex / metadata.columns);
  const x = sprite.atlasX + col * metadata.frameWidth;
  const y = sprite.atlasY + row * metadata.frameHeight;
  return {
    id: sprite.id,
    frameIndex,
    x,
    y,
    width: metadata.frameWidth,
    height: metadata.frameHeight,
    uv: [x / sprite.atlasWidth, y / sprite.atlasHeight,
      metadata.frameWidth / sprite.atlasWidth, metadata.frameHeight / sprite.atlasHeight],
    anchor: metadata.anchor
  };
}

export class SpriteAtlasLoader {
  constructor({ manifestUrl = DEFAULT_MANIFEST, maxAtlasSize = DEFAULT_MAX_ATLAS_SIZE, onError = null } = {}) {
    this.manifestUrl = manifestUrl;
    this.maxAtlasSize = maxAtlasSize;
    this.onError = onError;
    this.assets = new Map();
    this.backgrounds = new Map();
    this.errors = [];
    this.status = 'idle';
    this.atlasCanvas = null;
    this.manifest = null;
  }

  async load() {
    if (this.status === 'loading') return this.ready;
    this.status = 'loading';
    this.ready = this._load();
    await this.ready;
    return this;
  }

  async _load() {
    try {
      const response = await fetch(this.manifestUrl);
      if (!response.ok) throw new Error(`Manifest request failed (${response.status}): ${this.manifestUrl}`);
      const manifest = await response.json();
      if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.assets)) {
        throw new Error('Manifest must have version 1 and an assets array.');
      }
      this.manifest = manifest;
      const ids = new Set();
      const loaded = [];
      const backgrounds = [];
      await Promise.all(manifest.assets.map(async (asset) => {
        try {
          if (!asset || typeof asset.id !== 'string' || !asset.id || ids.has(asset.id)) {
            throw new Error(`Invalid or duplicate asset id "${asset?.id ?? ''}".`);
          }
          ids.add(asset.id);
          if (typeof asset.src !== 'string' || typeof asset.metadata !== 'string') {
            throw new Error(`Asset "${asset.id}" requires src and metadata paths.`);
          }
          if (typeof asset.license !== 'string' || !asset.license.trim()) {
            throw new Error(`Asset "${asset.id}" requires a license.`);
          }
          const metadataUrl = new URL(asset.metadata, document.baseURI);
          const metadata = await this._loadJson(metadataUrl.href);
          if (asset.id.startsWith('background.') && Array.isArray(metadata?.layers)) {
            if (!Number.isFinite(metadata.width) || metadata.width <= 0
                || !Number.isFinite(metadata.height) || metadata.height <= 0
                || metadata.layers.length === 0) {
              throw new Error(`Background "${asset.id}" requires positive width/height and at least one layer.`);
            }
            const layers = await Promise.all(metadata.layers.map(async (layer, index) => {
              if (!layer || typeof layer.path !== 'string' || !layer.path) {
                throw new Error(`Background "${asset.id}" layer ${index} requires a path.`);
              }
              const image = await this._loadImage(new URL(layer.path, metadataUrl).href);
              const spriteId = `${asset.id}::layer:${index}`;
              loaded.push({
                id: spriteId,
                license: asset.license,
                image,
                metadata: validateSpriteMetadata({
                  frameWidth: image.naturalWidth || image.width,
                  frameHeight: image.naturalHeight || image.height,
                  frameCount: 1,
                  animations: {},
                  anchor: { x: 0, y: 0 },
                  palette: [],
                  license: asset.license || 'project-generated'
                }, image.naturalWidth || image.width, image.naturalHeight || image.height, spriteId)
              });
              return {
                ...layer,
                spriteId,
                width: Number.isFinite(layer.width) && layer.width > 0 ? layer.width : metadata.width,
                height: Number.isFinite(layer.height) && layer.height > 0 ? layer.height : metadata.height
              };
            }));
            backgrounds.push({ id: asset.id, width: metadata.width, height: metadata.height, layers });
            return;
          }
          const image = await this._loadImage(new URL(asset.src, document.baseURI).href);
          const validated = validateSpriteMetadata(metadata, image.naturalWidth || image.width, image.naturalHeight || image.height, asset.id);
          loaded.push({ id: asset.id, license: asset.license, image, metadata: validated });
        } catch (error) {
          this._report(error);
        }
      }));
      this._pack(loaded);
      for (const background of backgrounds) {
        background.layers = background.layers.filter((layer) => this.assets.has(layer.spriteId));
        if (background.layers.length) this.backgrounds.set(background.id, background);
      }
      this.status = this.assets.size ? 'ready' : (this.errors.length ? 'failed' : 'ready');
    } catch (error) {
      this._report(error);
      this.status = 'failed';
    }
  }

  _loadJson(url) {
    return fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Metadata request failed (${response.status}): ${url}`);
      return response.json();
    });
  }

  _loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Image failed to load: ${url}`));
      image.src = url;
    });
  }

  _report(error) {
    const message = error instanceof Error ? error.message : String(error);
    this.errors.push(message);
    if (this.onError) this.onError(message);
    else console.warn(`[SpriteAtlas] ${message}`);
  }

  _pack(assets) {
    if (!assets.length) return;
    const maxSize = Math.max(1, this.maxAtlasSize);
    const ordered = [...assets].sort((a, b) => b.image.height - a.image.height || b.image.width - a.image.width);
    const placements = [];
    let x = 1;
    let y = 1;
    let shelfHeight = 0;
    for (const asset of ordered) {
      const width = asset.image.naturalWidth || asset.image.width;
      const height = asset.image.naturalHeight || asset.image.height;
      if (width + 2 > maxSize || height + 2 > maxSize) {
        this._report(new Error(`Sprite "${asset.id}" (${width}x${height}) exceeds atlas limit ${maxSize}.`));
        continue;
      }
      if (x + width + 1 > maxSize) {
        x = 1;
        y += shelfHeight + 1;
        shelfHeight = 0;
      }
      if (y + height + 1 > maxSize) {
        this._report(new Error(`Sprite "${asset.id}" does not fit in the ${maxSize}px atlas.`));
        continue;
      }
      placements.push({ asset, x, y, width, height });
      x += width + 1;
      shelfHeight = Math.max(shelfHeight, height);
    }
    if (!placements.length) return;

    const atlasWidth = Math.max(...placements.map(({ x, width }) => x + width + 1));
    const atlasHeight = Math.max(...placements.map(({ y, height }) => y + height + 1));
    const canvas = document.createElement('canvas');
    canvas.width = atlasWidth;
    canvas.height = atlasHeight;
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = false;
    for (const placement of placements) {
      context.drawImage(placement.asset.image, placement.x, placement.y);
      const sprite = {
        ...placement.asset,
        atlasX: placement.x,
        atlasY: placement.y,
        atlasWidth,
        atlasHeight
      };
      this.assets.set(sprite.id, sprite);
    }
    this.atlasCanvas = canvas;
  }

  get(id) {
    return this.assets.get(id) || null;
  }

  getBackground(id) {
    return this.backgrounds.get(id) || null;
  }

  find(ids) {
    for (const id of ids) {
      const sprite = this.get(id);
      if (sprite) return sprite;
    }
    return null;
  }

  resolve(id, animationName = null, timeSeconds = 0, explicitFrame = null) {
    const sprite = this.get(id);
    return sprite ? getSpriteFrame(sprite, animationName, timeSeconds, explicitFrame) : null;
  }

  drawFrame(ctx, frame, x, y, width, height, flipX = false) {
    const sprite = this.get(frame?.id);
    if (!sprite || !this.atlasCanvas || !frame) return false;
    const sx = frame.x;
    const sy = frame.y;
    ctx.save();
    if (flipX) {
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(this.atlasCanvas, sx, sy, frame.width, frame.height, 0, 0, width, height);
    } else {
      ctx.drawImage(this.atlasCanvas, sx, sy, frame.width, frame.height, x, y, width, height);
    }
    ctx.restore();
    return true;
  }
}
