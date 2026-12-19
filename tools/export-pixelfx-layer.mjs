#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/src/core/index.js';
import { encodePNG } from '../vendor/pixelfx/tools/lib/png.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [id, ...args] = process.argv.slice(2);
if (!id || id.startsWith('/') || id.includes('..')) {
  console.error('Usage: node tools/export-pixelfx-layer.mjs <category/effect> --layer front|back|all [--out DIR] [--seed N]');
  process.exit(2);
}
const value = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const layer = value('--layer', 'front');
if (!['front', 'back', 'all'].includes(layer)) throw new Error(`Unsupported layer: ${layer}`);
const seed = Number(value('--seed', '1'));
const outDir = resolve(root, value('--out', 'assets/effects/pixelfx-sheets'));
const mod = await import(`../vendor/pixelfx/src/fx/${id}.js`);
const meta = mod.meta;
if (!meta?.size || !meta?.duration) throw new Error(`Invalid PixelFX module: ${id}`);

const [w, h] = meta.size;
const fps = meta.fps || 30;
const count = Math.max(1, Math.ceil(meta.duration * fps));
const cols = Math.min(count, Math.max(1, Math.ceil(Math.sqrt((count * h) / w))));
const rows = Math.ceil(count / cols);
const sheetW = cols * w, sheetH = rows * h;
const sheet = new Uint8ClampedArray(sheetW * sheetH * 4);
const frame = createFrame(w, h);
const rgba = new Uint8ClampedArray(w * h * 4);
const fx = createFx(mod, { x: meta.origin?.[0] ?? 0, y: meta.origin?.[1] ?? 0, seed });

for (let i = 0; i < count; i++) {
  clearFrame(frame);
  if (layer === 'all') fx.draw(frame);
  else fx.draw(frame, layer);
  composite(frame, rgba, null);
  const ox = (i % cols) * w, oy = Math.floor(i / cols) * h;
  for (let y = 0; y < h; y++) {
    const src = y * w * 4;
    const dst = ((oy + y) * sheetW + ox) * 4;
    sheet.set(rgba.subarray(src, src + w * 4), dst);
  }
  fx.update(1 / fps);
}

const name = id.split('/').at(-1);
const json = {
  frames: Array.from({ length: count }, (_, i) => ({
    filename: `${name} ${i}`,
    frame: { x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w, h },
    sourceSize: { w, h },
    duration: Math.round(1000 / fps)
  })),
  meta: {
    app: 'https://github.com/patch-gg/pixelfx',
    version: '1',
    image: `${name}-${layer}.png`,
    format: 'RGBA8888',
    size: { w: sheetW, h: sheetH },
    scale: '1',
    frameTags: [{ name, from: 0, to: count - 1, direction: 'forward' }],
    pixelfx: {
      id, name: meta.name, fps, loop: meta.loop, frames: count,
      frameSize: [w, h], pivot: meta.origin ?? [0, 0], columns: cols, layer
    }
  }
};
mkdirSync(join(outDir, id), { recursive: true });
const pngPath = join(outDir, id, `${name}-${layer}.png`);
const jsonPath = join(outDir, id, `${name}-${layer}.json`);
writeFileSync(pngPath, encodePNG(sheetW, sheetH, sheet));
writeFileSync(jsonPath, JSON.stringify(json, null, 2));
console.log(`${id} [${layer}] ${count} frames -> ${pngPath} ${jsonPath}`);
