import { GameConfig } from '../config/GameConfig.js';

export class AssetManager {
  constructor() {
    this.manifest = null;
    this.images = new Map();
    this.jsonFiles = new Map();
    this.spriteMeta = new Map();
    this.loadedCount = 0;
    this.totalCount = 0;
  }

  async loadManifest(url = GameConfig.MANIFEST_URL) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load ASSET_MANIFEST.json (${response.status})`);
    }
    this.manifest = await response.json();
    return this.manifest;
  }

  loadImage(key, relativePath) {
    if (this.images.has(key)) {
      return Promise.resolve(this.images.get(key));
    }
    this.totalCount += 1;
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        this.loadedCount += 1;
        resolve(img);
      };
      img.onerror = () => {
        reject(new Error(`Failed to load image asset "${key}" at ${relativePath}`));
      };
      img.src = relativePath;
    });
  }

  async loadJSON(key, relativePath) {
    if (this.jsonFiles.has(key)) {
      return this.jsonFiles.get(key);
    }
    this.totalCount += 1;
    const res = await fetch(relativePath);
    if (!res.ok) {
      throw new Error(`Failed to load JSON "${key}" at ${relativePath}`);
    }
    const data = await res.json();
    this.jsonFiles.set(key, data);
    this.loadedCount += 1;
    return data;
  }

  /**
   * Chuẩn hóa metadata từ Sprite Sheet JSON (tương thích Aseprite / patch-gg/pixelfx)
   */
  async loadPixelFxSpriteSheet(key, imagePath, jsonPath) {
    const [image, rawMeta] = await Promise.all([
      this.loadImage(key, imagePath),
      this.loadJSON(`${key}_meta`, jsonPath)
    ]);

    const sourceFrames = Array.isArray(rawMeta.frames)
      ? rawMeta.frames
      : Object.values(rawMeta.frames || {});
    if (!sourceFrames.length) {
      throw new Error(`Sprite sheet "${key}" has no frame metadata.`);
    }

    const frames = sourceFrames.map((item, index) => {
      const rect = item.frame || item;
      const frame = {
        x: Number(rect.x),
        y: Number(rect.y),
        w: Number(rect.w),
        h: Number(rect.h),
        durationMs: Number(item.duration ?? item.durationMs ?? 100)
      };
      const validNumbers = Object.values(frame).every(Number.isFinite);
      if (!validNumbers || frame.x < 0 || frame.y < 0 || frame.w <= 0 || frame.h <= 0 ||
          frame.durationMs <= 0 || frame.x + frame.w > image.width || frame.y + frame.h > image.height) {
        throw new Error(`Invalid frame ${index} in sprite sheet "${key}".`);
      }
      return frame;
    });

    const pixelfxMeta = rawMeta.meta?.pixelfx || {};
    const pivot = pixelfxMeta.pivot || rawMeta.meta?.pivot || rawMeta.pivot || { x: 0.5, y: 0.5 };
    const normalizedPivot = {
      x: Number(Array.isArray(pivot) ? pivot[0] : (pivot.x ?? 0.5)),
      y: Number(Array.isArray(pivot) ? pivot[1] : (pivot.y ?? 0.5))
    };
    if (!Number.isFinite(normalizedPivot.x) || !Number.isFinite(normalizedPivot.y) ||
        normalizedPivot.x < 0 || normalizedPivot.y < 0 ||
        normalizedPivot.x > frames[0].w || normalizedPivot.y > frames[0].h) {
      throw new Error(`Invalid pivot in sprite sheet "${key}".`);
    }

    const fpsValue = Number(pixelfxMeta.fps ?? rawMeta.meta?.fps ?? 0);
    if (!Number.isFinite(fpsValue) || fpsValue < 0) {
      throw new Error(`Invalid animation fps in sprite sheet "${key}".`);
    }

    const normalized = {
      key,
      image,
      frames,
      pivot: normalizedPivot,
      fps: fpsValue || null,
      loop: pixelfxMeta.loop ?? rawMeta.meta?.loop ?? true
    };
    this.spriteMeta.set(key, normalized);
    return normalized;
  }

  getSpriteSheet(key) {
    return this.spriteMeta.get(key) || null;
  }

  getImage(key) {
    return this.images.get(key) || null;
  }

  getJSON(key) {
    return this.jsonFiles.get(key) || null;
  }

  getProgress() {
    if (this.totalCount === 0) return 1;
    return this.loadedCount / this.totalCount;
  }
}
