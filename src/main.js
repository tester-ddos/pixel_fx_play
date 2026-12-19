import { VulkanContext } from './graphics/vulkan/VulkanContext.js';
import { GameConfig } from './config/GameConfig.js';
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
import { StartScreen } from './ui/StartScreen.js';
import { getCharacter } from './data/CharacterCatalog.js';

const SETTINGS_KEY = 'ec_25d_settings_v1';
const QUALITY_NAMES = Object.keys(GameConfig.GRAPHICS_PRESETS);

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return {
      muted: typeof saved.muted === 'boolean' ? saved.muted : false,
      quality: QUALITY_NAMES.includes(saved.quality) ? saved.quality : 'HIGH'
    };
  } catch (error) {
    console.warn('[Settings] Could not read local settings; defaults will be used.', error);
    return { muted: false, quality: 'HIGH' };
  }
}

class ElementalChroniclesVulkanApp {
  constructor() {
    this.container = document.getElementById('game-container');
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
    this.settings = readSettings();
    this.audio.muted = this.settings.muted;
    this.pixelFX = new PixelFXManager({ quality: this.settings.quality });
    this.fxBackCanvas = document.createElement('canvas');
    this.fxFrontCanvas = document.createElement('canvas');
    for (const canvas of [this.fxBackCanvas, this.fxFrontCanvas]) {
      canvas.width = this.vulkan.logicalWidth;
      canvas.height = this.vulkan.logicalHeight;
      canvas.getContext('2d').imageSmoothingEnabled = false;
    }

    this.scene = new GameScene(this);
    this.hasStarted = false;
    this.startScreen = new StartScreen({
      root: document.getElementById('menu-root'),
      selectedCharacter: this.saveSystem.state.characterId,
      settings: this.settings,
      onStart: (characterId) => this.startGame(characterId),
      onSettings: (settings) => this.applySettings(settings)
    });

    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true });
    window.addEventListener('keydown', () => this.audio.unlock(), { once: true });

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      () => this.render()
    );
  }

  update(dt) {
    if (this.hasStarted) {
      this.scene.update(dt);
      this.pixelFX.update(dt);
    }
    this.input.endFrame();
  }

  startGame(characterId) {
    const character = getCharacter(characterId);
    this.saveSystem.state.characterId = character.id;
    this.saveSystem.state.name = character.name;
    this.saveSystem.save();
    this.hasStarted = true;
    this.input.clear();
    this.input.touchRoot?.classList.toggle('active', this.input.touchEnabled);
    if (this.input.touchEnabled) {
      try {
        const fullscreen = this.container.requestFullscreen?.();
        const lockLandscape = () => {
          if (typeof screen === 'undefined' || !screen.orientation?.lock) return;
          screen.orientation.lock('landscape')
            .catch((error) => console.info('[Display] Landscape lock is unavailable.', error));
        };
        if (fullscreen?.then) {
          fullscreen.then(lockLandscape)
            .catch((error) => console.info('[Display] Fullscreen request was declined.', error));
        } else {
          lockLandscape();
        }
      } catch (error) {
        console.info('[Display] Fullscreen or landscape lock is unavailable.', error);
      }
    }
  }

  applySettings(settings) {
    this.settings = settings;
    this.audio.muted = settings.muted;
    this.pixelFX.setQuality(settings.quality);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
      console.warn('[Settings] Local settings could not be saved.', error);
    }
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
