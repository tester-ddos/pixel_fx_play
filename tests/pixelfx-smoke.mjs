import assert from 'node:assert/strict';
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/src/core/index.js';
import { PixelFXManager } from '../src/engine/PixelFXManager.js';
import { AssetManager } from '../src/engine/AssetManager.js';

const effects = [
  ['fire/torch', '../vendor/pixelfx/src/fx/fire/torch.js'],
  ['fire/campfire', '../vendor/pixelfx/src/fx/fire/campfire.js'],
  ['water/ripples', '../vendor/pixelfx/src/fx/water/ripples.js'],
  ['water/splash', '../vendor/pixelfx/src/fx/water/splash.js'],
  ['lightning/spark-arc', '../vendor/pixelfx/src/fx/lightning/spark-arc.js'],
  ['weather/falling-leaves', '../vendor/pixelfx/src/fx/weather/falling-leaves.js'],
  ['weather/fireflies', '../vendor/pixelfx/src/fx/weather/fireflies.js'],
  ['nature/leaf-storm', '../vendor/pixelfx/src/fx/nature/leaf-storm.js'],
  ['ui/achievement', '../vendor/pixelfx/src/fx/ui/achievement.js'],
  ['pickups/collect-burst', '../vendor/pixelfx/src/fx/pickups/collect-burst.js'],
  ['transitions/diamond-wipe', '../vendor/pixelfx/src/fx/transitions/diamond-wipe.js']
];

for (const [id, path] of effects) {
  const mod = await import(path);
  const [width, height] = mod.meta.size;
  const frame = createFrame(width, height);
  const fx = createFx(mod, { x: mod.meta.origin?.[0] ?? 0, y: mod.meta.origin?.[1] ?? 0, seed: 123 });
  for (let i = 0; i < 3; i++) fx.update(1 / 60);
  clearFrame(frame);
  fx.draw(frame);
  const rgba = new Uint8ClampedArray(width * height * 4);
  composite(frame, rgba, null);
  let opaqueOrVisible = false;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 0) { opaqueOrVisible = true; break; }
  assert.ok(opaqueOrVisible, `${id} should draw non-empty output`);
  console.log(`PASS effect render ${id}`);
}


const fireflies = await import('../vendor/pixelfx/src/fx/weather/fireflies.js');
const fireflyFrame = createFrame(...fireflies.meta.size);
const fireflyFx = createFx(fireflies, {
  x: fireflies.meta.origin[0], y: fireflies.meta.origin[1], seed: 55
});
clearFrame(fireflyFrame);
fireflyFx.draw(fireflyFrame, 'front');
const fireflyRgba = new Uint8ClampedArray(fireflyFrame.w * fireflyFrame.h * 4);
composite(fireflyFrame, fireflyRgba, null);
let transparentPixels = 0;
let visiblePixels = 0;
for (let i = 3; i < fireflyRgba.length; i += 4) {
  if (fireflyRgba[i] === 0) transparentPixels++;
  else visiblePixels++;
}
assert.ok(transparentPixels > 0 && visiblePixels > 0, 'Fireflies front pass must be a transparent overlay');
console.log('PASS Fireflies front-pass transparency');

class FakeImageData {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }
}
globalThis.ImageData = FakeImageData;
globalThis.document = {
  createElement() {
    return {
      width: 0, height: 0,
      getContext() { return { putImageData() {} }; }
    };
  }
};

const manager = new PixelFXManager({ quality: 'LOW', onWarning: () => {} });
assert.equal(manager.hasEffect('water/ripples'), true);
assert.equal(manager.hasEffect('missing/effect'), false);
const id = await manager.spawn('water/ripples', {
  id: 'manager-test', x: 100, y: 80, seed: 17, scale: 1.5, layer: 'front'
});
assert.equal(id, 'manager-test');
assert.equal(manager.getActiveCount(), 1);
// The module loader is lazy and caches the module after first spawn.
assert.ok(manager.getEffect('water/ripples'));
assert.equal(manager.setPosition(id, 120, 90), true);
manager.update(1 / 30);
let drawArgs = null;
const ctx = {
  imageSmoothingEnabled: true,
  drawImage(...args) { drawArgs = args; }
};
manager.render({ ctx }, { x: 10, y: 10 }, 'front');
assert.ok(drawArgs);
assert.deepEqual(drawArgs.slice(1), [8, 35, 204, 78]);
assert.equal(ctx.imageSmoothingEnabled, true);
manager.stopById(id);
manager.update(0.5);
assert.equal(manager.getActiveCount(), 0);

const pending = manager.spawn('weather/fireflies', { id: 'cancel-on-clear' });
manager.clear();
assert.equal(await pending, null);
assert.equal(await manager.spawn('not/registered'), null);
manager.registerEffect('custom/test', async () => ({
  meta: { name: 'Test', size: [8, 8], origin: [4, 4], duration: 1, loop: false, options: {} },
  create: () => ({ update() {}, draw(p) { p.px(0, 0, 0xffffff); } })
}));
assert.equal(manager.hasEffect('custom/test'), true);
assert.equal(await manager.spawn('custom/test', { id: 'custom-test' }), 'custom-test');
manager.clear();

const budgetManager = new PixelFXManager({ quality: 'LOW', onWarning: () => {} });
assert.ok(await budgetManager.spawn('water/ripples', { id: 'low-1' }));
assert.ok(await budgetManager.spawn('water/ripples', { id: 'low-2' }));
assert.ok(await budgetManager.spawn('water/ripples', { id: 'low-3' }));
assert.equal(await budgetManager.spawn('water/ripples', { id: 'low-4' }), null);
budgetManager.clear();

const assets = new AssetManager();
assets.loadImage = async () => ({ width: 64, height: 32 });
assets.loadJSON = async () => ({
  frames: [
    { frame: { x: 0, y: 0, w: 16, h: 16 }, duration: 80 },
    { frame: { x: 16, y: 0, w: 16, h: 16 }, duration: 120 }
  ],
  meta: { pixelfx: { fps: 12, loop: true, pivot: [8, 14] } }
});
const sheet = await assets.loadPixelFxSpriteSheet('test', 'test.png', 'test.json');
assert.equal(sheet.frames.length, 2);
assert.deepEqual(sheet.pivot, { x: 8, y: 14 });
assert.equal(sheet.frames[1].durationMs, 120);
assert.equal(sheet.fps, 12);
assets.loadJSON = async () => ({
  frames: [{ frame: { x: 0, y: 0, w: 16, h: 16 }, duration: 100 }],
  meta: { pixelfx: { pivot: [20, 20] } }
});
await assert.rejects(
  () => assets.loadPixelFxSpriteSheet('bad-anchor', 'bad.png', 'bad.json'),
  /Invalid pivot/
);
console.log('PASS manager lifecycle, registration/lookup, camera transform, scale, cleanup and budget');
console.log('PASS AssetManager frames, duration, pivot and animation metadata');
