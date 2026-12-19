import { VulkanContext } from './graphics/vulkan/VulkanContext.js';
import { CommandBuffer } from './graphics/vulkan/CommandBuffer.js';
import { SpriteAtlasLoader } from './graphics/SpriteAtlasLoader.js';
import { Lighting25D } from './graphics/vulkan/Lighting25D.js';
import { RenderGraph } from './graphics/vulkan/RenderGraph.js';
import { GameLoop } from './core/GameLoop.js';
import { EventSystem } from './core/EventSystem.js';
import { InputManager } from './core/InputManager.js';
import { AudioManager } from './core/AudioManager.js';
import { SaveSystem } from './data/SaveSystem.js';
import { SaveControls } from './ui/SaveControls.js';
import { DayNightSystem } from './world/DayNightSystem.js';
import { GameScene } from './scenes/GameScene.js';
import { PixelFXManager } from './engine/PixelFXManager.js';

class ElementalChroniclesVulkanApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.vulkan = new VulkanContext(this.canvas);
    this.cmd = new CommandBuffer();
    const atlasLimit = this.vulkan.isWebGL2
      ? this.vulkan.gl.getParameter(this.vulkan.gl.MAX_TEXTURE_SIZE)
      : undefined;
    this.spriteAtlas = new SpriteAtlasLoader({ maxAtlasSize: atlasLimit || undefined });
    this.cmd.setSpriteAtlas(this.spriteAtlas);
    // Startup is not blocked; scene fallback quads remain available until loading completes.
    this.spriteAtlasReady = this.spriteAtlas.load();
    this.lighting = new Lighting25D();
    this.renderGraph = new RenderGraph(this.vulkan, this.cmd, this.lighting);

    this.events = new EventSystem();
    this.input = new InputManager({ touchRoot: document.getElementById('touch-controls') });
    this.audio = new AudioManager();
    this.saveSystem = new SaveSystem({ events: this.events });
    this.saveControls = SaveControls.mount(this.saveSystem, document.getElementById('save-controls'));
    this.dayNight = new DayNightSystem();
    this.pixelFX = new PixelFXManager({ quality: 'HIGH' });
    this.fxBackCanvas = document.createElement('canvas');
    this.fxFrontCanvas = document.createElement('canvas');
    for (const canvas of [this.fxBackCanvas, this.fxFrontCanvas]) {
      canvas.width = this.vulkan.logicalWidth;
      canvas.height = this.vulkan.logicalHeight;
      canvas.getContext('2d').imageSmoothingEnabled = false;
    }

    this.scene = new GameScene(this);

    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true });
    window.addEventListener('keydown', () => this.audio.unlock(), { once: true });

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      () => this.render()
    );
  }

  update(dt) {
    this.scene.update(dt);
    this.pixelFX.update(dt);
    this.input.endFrame();
  }

  render() {
    this.cmd.beginFrame();
    const camera = this.scene.camera.getOffset();
    this.scene.enqueueRender(this.cmd, this.lighting, camera);
    for (const [layer, canvas] of [['back', this.fxBackCanvas], ['front', this.fxFrontCanvas]]) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.pixelFX.render({ ctx }, camera, layer);
    }
    this.renderGraph.execute('HIGH', {
      back: this.fxBackCanvas,
      front: this.fxFrontCanvas
    });
  }

  start() {
    this.loop.start();
  }
}

const app = new ElementalChroniclesVulkanApp();
window.__EC_GAME__ = app;
app.start();
