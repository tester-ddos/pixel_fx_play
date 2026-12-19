import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SpriteAtlasLoader, validateSpriteMetadata, getSpriteFrame } from '../src/graphics/SpriteAtlasLoader.js';
import { CommandBuffer } from '../src/graphics/vulkan/CommandBuffer.js';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const manifest = await readJson(new URL('../ASSET_MANIFEST.json', import.meta.url));
assert.equal(manifest.version, 1);
assert.ok(Array.isArray(manifest.assets) && manifest.assets.length > 0);

for (const asset of manifest.assets) {
  const metadata = await readJson(new URL(`../${asset.metadata.replace(/^\.\//, '')}`, import.meta.url));
  const png = await readFile(new URL(`../${asset.src.replace(/^\.\//, '')}`, import.meta.url));
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', `${asset.id} is a PNG`);
  const imageWidth = png.readUInt32BE(16);
  const imageHeight = png.readUInt32BE(20);
  if (asset.id.startsWith('background.')) {
    assert.equal(metadata.frameWidth, 480, `${asset.id} background width`);
    assert.equal(metadata.frameHeight, 270, `${asset.id} background height`);
    assert.ok(Number.isFinite(metadata.parallaxSpeed), `${asset.id} parallax speed`);
  }
  validateSpriteMetadata(metadata, imageWidth, imageHeight, asset.id);
}

const compact = validateSpriteMetadata({
  frameWidth: 16,
  frameHeight: 16,
  frameCount: 6,
  animations: { ground: [0, 2, 5] },
  anchor: { x: 0.5, y: 1 },
  palette: ['#112233'],
  license: 'project-generated'
}, 48, 32, 'compact-test');
assert.deepEqual(compact.animations.ground, { frames: [0, 2, 5], fps: 1, loop: true });

const sprite = {
  id: 'uv-test',
  atlasX: 10,
  atlasY: 20,
  atlasWidth: 128,
  atlasHeight: 64,
  metadata: validateSpriteMetadata({
    frameWidth: 16,
    frameHeight: 16,
    frameCount: 6,
    animations: {
      loop: { frames: [1, 5], fps: 2, loop: true },
      once: { frames: [2, 4], fps: 2, loop: false }
    },
    anchor: { x: 0.25, y: 0.75 },
    palette: [],
    license: 'project-generated'
  }, 48, 32, 'uv-test')
};
const secondFrame = getSpriteFrame(sprite, 'loop', 0.6);
assert.equal(secondFrame.frameIndex, 5);
assert.deepEqual([secondFrame.x, secondFrame.y], [42, 36]);
assert.deepEqual(secondFrame.uv, [42 / 128, 36 / 64, 16 / 128, 16 / 64]);
assert.deepEqual(secondFrame.anchor, { x: 0.25, y: 0.75 });
assert.equal(getSpriteFrame(sprite, 'loop', 1.1).frameIndex, 1, 'loop animations wrap frames');
assert.equal(getSpriteFrame(sprite, 'once', 4).frameIndex, 4, 'non-loop animations clamp to their last frame');
assert.throws(() => validateSpriteMetadata({
  frameWidth: 16,
  frameHeight: 16,
  frameCount: 1,
  animations: { broken: [1] },
  anchor: { x: 0.5, y: 1 },
  palette: [],
  license: 'project-generated'
}, 16, 16, 'invalid-test'), /invalid frame 1/);

const nativeFetch = globalThis.fetch;
const nativeImage = globalThis.Image;
const nativeDocument = globalThis.document;
globalThis.document = {
  baseURI: new URL('../index.html', import.meta.url).href,
  createElement: () => ({
    width: 0,
    height: 0,
    getContext: () => ({ imageSmoothingEnabled: true, drawImage() {} })
  })
};
globalThis.Image = class {
  set src(url) {
    readFile(new URL(url)).then((bytes) => {
      this.width = bytes.readUInt32BE(16);
      this.height = bytes.readUInt32BE(20);
      this.naturalWidth = this.width;
      this.naturalHeight = this.height;
      this.onload();
    }, () => this.onerror());
  }
};
globalThis.fetch = async (url) => {
  const text = await readFile(new URL(url, document.baseURI), 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(text) };
};
const atlas = await new SpriteAtlasLoader().load();
assert.equal(atlas.status, 'ready');
assert.deepEqual(atlas.errors, []);
assert.ok(atlas.atlasCanvas.width > 0 && atlas.atlasCanvas.height > 0);
for (const asset of manifest.assets) {
  assert.ok(atlas.get(asset.id), `${asset.id} is packed into the atlas`);
  assert.ok(atlas.resolve(asset.id), `${asset.id} resolves a frame`);
}
const commandBuffer = new CommandBuffer(4);
commandBuffer.setSpriteAtlas(atlas);
assert.equal(commandBuffer.drawSprite({
  id: 'player.traveler',
  x: 100,
  y: 100,
  animation: 'walk',
  time: 0.3,
  flipX: true
}), true);
assert.equal(commandBuffer.drawSprite({
  id: 'player.wayfarer_female',
  x: 140,
  y: 100,
  animation: 'skill',
  time: 0.3
}), true, 'female character skill animation resolves from the atlas');
assert.equal(commandBuffer.quadCommands[1].spriteFrame.frameIndex, 20);
const spriteCommand = commandBuffer.quadCommands[0];
assert.deepEqual({
  x: spriteCommand.x,
  y: spriteCommand.y,
  w: spriteCommand.w,
  h: spriteCommand.h,
  frameIndex: spriteCommand.spriteFrame.frameIndex,
  textured: spriteCommand.textured,
  flipX: spriteCommand.flipX
}, { x: 84, y: 71, w: 32, h: 32, frameIndex: 5, textured: true, flipX: true });
assert.equal(commandBuffer.drawSprite({ id: 'missing.sprite', x: 0, y: 0 }), false);
globalThis.fetch = nativeFetch;
globalThis.Image = nativeImage;
globalThis.document = nativeDocument;

console.log(`PASS sprite metadata, compact/object animations, UVs and ${manifest.assets.length} manifest assets`);
