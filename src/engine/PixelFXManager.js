import { createFrame, clearFrame, createFx, composite } from '../../vendor/pixelfx/src/core/index.js';
import { GameConfig } from '../config/GameConfig.js';

const EFFECTS = Object.freeze({
  'fire/torch': () => import('../../vendor/pixelfx/src/fx/fire/torch.js'),
  'fire/campfire': () => import('../../vendor/pixelfx/src/fx/fire/campfire.js'),
  'water/ripples': () => import('../../vendor/pixelfx/src/fx/water/ripples.js'),
  'water/splash': () => import('../../vendor/pixelfx/src/fx/water/splash.js'),
  'lightning/spark-arc': () => import('../../vendor/pixelfx/src/fx/lightning/spark-arc.js'),
  'weather/falling-leaves': () => import('../../vendor/pixelfx/src/fx/weather/falling-leaves.js'),
  'weather/fireflies': () => import('../../vendor/pixelfx/src/fx/weather/fireflies.js'),
  'nature/leaf-storm': () => import('../../vendor/pixelfx/src/fx/nature/leaf-storm.js'),
  'ui/achievement': () => import('../../vendor/pixelfx/src/fx/ui/achievement.js'),
  'pickups/collect-burst': () => import('../../vendor/pixelfx/src/fx/pickups/collect-burst.js'),
  'transitions/diamond-wipe': () => import('../../vendor/pixelfx/src/fx/transitions/diamond-wipe.js')
});

const QUALITY_LIMITS = Object.freeze(Object.fromEntries(
  Object.entries(GameConfig.GRAPHICS_PRESETS).map(([key, preset]) => [key, preset.maxEffects])
));
const PARTICLE_BUDGETS = Object.freeze(Object.fromEntries(
  Object.entries(GameConfig.GRAPHICS_PRESETS).map(([key, preset]) => [key, preset.effectBudget])
));
const EFFECT_COSTS = Object.freeze({
  'fire/torch': 3, 'fire/campfire': 5, 'water/ripples': 2, 'water/splash': 4,
  'lightning/spark-arc': 3, 'weather/falling-leaves': 3, 'weather/fireflies': 7,
  'nature/leaf-storm': 5, 'ui/achievement': 3, 'pickups/collect-burst': 3, 'transitions/diamond-wipe': 8
});

export class PixelFXManager {
  constructor({ quality = 'MEDIUM', onWarning = console.warn } = {}) {
    this.registry = new Map(Object.entries(EFFECTS));
    this.moduleCache = new Map();
    this.active = [];
    this.framePools = new Map();
    this.quality = quality;
    this.maxActive = QUALITY_LIMITS[quality] ?? QUALITY_LIMITS.MEDIUM;
    this.particleBudget = PARTICLE_BUDGETS[quality] ?? PARTICLE_BUDGETS.MEDIUM;
    this.onWarning = onWarning;
    this.nextId = 1;
    this.generation = 0;
  }

  registerEffect(id, loader) {
    if (typeof id !== 'string' || !id || typeof loader !== 'function') {
      throw new TypeError('registerEffect requires an id and a module loader.');
    }
    this.registry.set(id, loader);
  }

  hasEffect(id) {
    return this.registry.has(id);
  }

  getEffect(id) {
    return this.moduleCache.get(id) ?? null;
  }

  getActiveCount() {
    return this.active.length;
  }

  setQuality(quality) {
    this.quality = QUALITY_LIMITS[quality] ? quality : 'MEDIUM';
    this.maxActive = QUALITY_LIMITS[this.quality];
    this.particleBudget = PARTICLE_BUDGETS[this.quality];
    if (this.active.length > this.maxActive) {
      const excess = this.active.length - this.maxActive;
      for (const entry of this.active.slice(0, excess)) entry.fx.stop();
    }
  }

  async spawn(effectId, options = {}) {
    const generation = this.generation;
    const loader = this.registry.get(effectId);
    if (!loader) {
      this.onWarning?.(`[PixelFX] Unsupported effect "${effectId}".`);
      return null;
    }
    const cost = EFFECT_COSTS[effectId] ?? 2;
    const activeCost = this.active.reduce((sum, item) => sum + item.cost, 0);
    if (this.active.length >= this.maxActive || activeCost + cost > this.particleBudget) {
      const victim = this.active.find((entry) => entry.priority < (options.priority ?? 0));
      if (victim) victim.fx.stop();
      return null;
    }

    try {
      let mod = this.moduleCache.get(effectId);
      if (!mod) {
        mod = await loader();
        if (!mod?.meta || (!mod.create && !mod.draw)) throw new Error('Invalid PixelFX module contract.');
        this.moduleCache.set(effectId, mod);
      }

      if (generation !== this.generation) return null;
      const committedCost = this.active.reduce((sum, item) => sum + item.cost, 0);
      if (this.active.length >= this.maxActive || committedCost + cost > this.particleBudget) return null;
      const meta = mod.meta;
      const width = Math.max(1, Math.floor(meta.size?.[0] ?? 64));
      const height = Math.max(1, Math.floor(meta.size?.[1] ?? 64));
      const frame = this._acquireFrame(width, height);
      const imageData = new ImageData(width, height);
      const fxCanvas = document.createElement('canvas');
      fxCanvas.width = width;
      fxCanvas.height = height;
      const fxCanvasCtx = fxCanvas.getContext('2d', { alpha: true });
      if (!fxCanvasCtx) throw new Error('Could not create transparent PixelFX surface.');
      const origin = meta.origin ?? [Math.floor(width / 2), Math.floor(height / 2)];
      const { id, tag, priority, scale, x, y, layer, z, skipBack, ttl, ...fxOptions } = options;
      const entry = {
        id: id ?? `pixelfx-${this.nextId++}`,
        effectId,
        tag: tag ?? null,
        priority: priority ?? 0,
        cost,
        scale: Math.min(4, Math.max(0.25, Number(scale ?? 1) || 1)),
        x: Number.isFinite(Number(x)) ? Number(x) : 0,
        y: Number.isFinite(Number(y)) ? Number(y) : 0,
        layer: layer ?? 'front',
        z: z ?? 0,
        remaining: Number.isFinite(ttl) ? Math.max(0, ttl) : null,
        skipBack: Boolean(skipBack),
        origin,
        frame,
        imageData,
        fxCanvas,
        fxCanvasCtx,
        fx: createFx(mod, {
          ...fxOptions,
          x: origin[0],
          y: origin[1],
          seed: options.seed ?? 1
        })
      };

      const previous = this.active.find((item) => item.id === entry.id);
      if (previous) this._release(previous);
      this.active.push(entry);
      this.active.sort((a, b) => a.z - b.z);
      return entry.id;
    } catch (error) {
      this.onWarning?.(`[PixelFX] Failed to load "${effectId}": ${error.message}`);
      return null;
    }
  }

  update(dt) {
    for (const entry of this.active) {
      entry.fx.update(dt);
      if (entry.remaining !== null) {
        entry.remaining -= dt;
        if (entry.remaining <= 0) entry.fx.stop();
      }
    }
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (this.active[i].fx.done()) this._releaseAt(i);
    }
  }

  render(renderer, camera = { x: 0, y: 0 }, layer = 'front') {
    const ctx = renderer.ctx;
    if (!ctx) return;
    for (const entry of this.active) {
      if (entry.layer !== layer) continue;
      clearFrame(entry.frame);
      if (!entry.skipBack) entry.fx.draw(entry.frame, 'back');
      entry.fx.draw(entry.frame, 'front');
      composite(entry.frame, entry.imageData.data, null);
      const screenX = Math.round(entry.x - (camera.x ?? 0) - entry.origin[0] * entry.scale);
      const screenY = Math.round(entry.y - (camera.y ?? 0) - entry.origin[1] * entry.scale);
      entry.fxCanvasCtx.putImageData(entry.imageData, 0, 0);
      const previousSmoothing = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(entry.fxCanvas, screenX, screenY,
        entry.frame.w * entry.scale, entry.frame.h * entry.scale);
      ctx.imageSmoothingEnabled = previousSmoothing;
    }
  }

  setPosition(id, x, y) {
    if (!Number.isFinite(Number(x)) || !Number.isFinite(Number(y))) return false;
    const entry = this.active.find((item) => item.id === id);
    if (!entry) return false;
    entry.x = x;
    entry.y = y;
    return true;
  }

  stopById(id) {
    for (const entry of this.active) if (entry.id === id) entry.fx.stop();
  }

  stopByTag(tag) {
    for (const entry of this.active) if (entry.tag === tag) entry.fx.stop();
  }

  clear() {
    this.generation += 1;
    while (this.active.length) this._releaseAt(this.active.length - 1);
  }

  _acquireFrame(width, height) {
    const key = `${width}x${height}`;
    const pool = this.framePools.get(key);
    return pool?.pop() ?? createFrame(width, height);
  }

  _release(entry) {
    const index = this.active.indexOf(entry);
    if (index >= 0) this._releaseAt(index);
  }

  _releaseAt(index) {
    const [entry] = this.active.splice(index, 1);
    const key = `${entry.frame.w}x${entry.frame.h}`;
    if (!this.framePools.has(key)) this.framePools.set(key, []);
    const pool = this.framePools.get(key);
    if (pool.length < 8) pool.push(entry.frame);
  }
}
