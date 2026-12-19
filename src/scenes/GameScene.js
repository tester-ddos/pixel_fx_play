import { GameConfig } from '../config/GameConfig.js';
import { Camera } from '../core/Camera.js';
import { IsoDepthEngine } from '../core/IsoDepthEngine.js';
import { Player25D } from '../entities/Player25D.js';
import { Enemy25D } from '../entities/Enemy25D.js';
import { NPC_CATALOG, GATE_CATALOG } from '../data/WorldCatalog.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { FishingSystem } from '../systems/FishingSystem.js';
import { CraftingSystem } from '../systems/CraftingSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { DungeonSystem } from '../systems/DungeonSystem.js';
import { ArenaPvpSystem } from '../systems/ArenaPvpSystem.js';
import { NetworkSyncStub } from '../systems/NetworkSyncStub.js';
import { HUD } from '../ui/HUD.js';

function animationFrames(animation) {
  return Array.isArray(animation) ? animation : (animation?.frames || []);
}

export class GameScene {
  constructor(app) {
    this.app = app;
    this.worldWidth = 1920;
    this.camera = new Camera({ worldWidth: this.worldWidth });
    this.player = new Player25D(app.saveSystem.state);

    this.combat = new CombatSystem(app.events, app.audio);
    this.combat.pixelFX = app.pixelFX;
    this.fishing = new FishingSystem(app.events, app.audio);
    this.crafting = new CraftingSystem(app.events, app.audio);
    this.quests = new QuestSystem(app.events);
    this.quests.init(app.saveSystem.state);
    this.dungeon = new DungeonSystem(app.events);
    this.arena = new ArenaPvpSystem(app.events);
    this.arena.init(app.saveSystem.state);
    this.netSync = new NetworkSyncStub();
    this.hud = new HUD();
    this.inventoryOpen = false;
    this.animationTime = 0;
    this.lastAmbientElement = null;
    this.lastNightState = null;
    this.app.events.on('quest:completed', (quest) => {
      this.app.pixelFX.spawn('ui/achievement', {
        id: `quest-toast-${quest.id}-${Date.now()}`,
        x: this.camera.x + 240,
        y: this.camera.y + 44,
        layer: 'front',
        priority: 3,
        z: 50,
        title: 'QUEST',
        text: 'COMPLETE',
        skipBack: true,
        seed: quest.id.length
      });
    });

    // Tài nguyên trên bản đồ
    this.resourceNodes = [
      { id: 'res_1', kind: 'TREE', resourceId: 'wood', x: 310, y: 152, hp: 3, color: [0.13, 0.55, 0.24, 1] },
      { id: 'res_2', kind: 'ORE',  resourceId: 'ore',  x: 460, y: 198, hp: 3, color: [0.58, 0.64, 0.72, 1] },
      { id: 'res_3', kind: 'CRYSTAL', resourceId: 'crystal', x: 960, y: 150, hp: 3, color: [0.22, 0.74, 0.97, 1] }
    ];
    this.colliders = [
      ...this.resourceNodes.map((node) => ({ x: node.x, y: node.y, radiusX: node.kind === 'TREE' ? 13 : 10, radiusY: 9 })),
      ...NPC_CATALOG.map((npc) => ({ x: npc.x, y: npc.y, radiusX: 8, radiusY: 7 })),
      ...GATE_CATALOG.map((gate) => ({ x: gate.x, y: gate.y, radiusX: 12, radiusY: 10 }))
    ];

    // Quái vật hoang dã ban đầu
    this.enemies = [
      new Enemy25D({ id: 'mob_1', name: 'Slime Mộc', element: 'WOOD', x: 520, y: 170, maxHp: 55, atk: 8, xp: 25, gold: 20 }),
      new Enemy25D({ id: 'mob_2', name: 'Tinh Linh Lửa', element: 'FIRE', x: 740, y: 195, maxHp: 75, atk: 12, xp: 35, gold: 30 }),
      new Enemy25D({ id: 'mob_3', name: 'Golem Lôi', tier: 'miniboss', element: 'LIGHTNING', x: 1040, y: 180, maxHp: 140, atk: 16, xp: 80, gold: 75 })
    ];
  }

  update(dt) {
    const { input, dayNight } = this.app;
    this.animationTime += dt;
    dayNight.update(dt);
    this.netSync.update(dt);
    this._syncAmbientEffects();

    // Điều khiển phím tắt
    if (input.isPressed('KeyF')) {
      this.fishing.toggle(this.player);
    }
    this.player.isFishing = this.fishing.isFishing;
    if (this.fishing.isFishing) {
      this.player.animationTime += dt;
      this.fishing.update(dt);
      if (input.wasPressedAny('Space', 'KeyE')) {
        this.fishing.toggle(this.player);
        this.player.isFishing = this.fishing.isFishing;
      }
      return;
    }

    if (input.wasPressedAny('KeyI')) this.inventoryOpen = !this.inventoryOpen;
    if (this.inventoryOpen) {
      if (input.wasPressedAny('Escape', 'KeyE')) this.inventoryOpen = false;
      return;
    }

    if (input.wasPressedAny('Space')) this.player.jump();
    if (input.isPressed('KeyQ')) {
      const next = this.player.cycleElement();
      this.player.say(`Hệ: ${GameConfig.ELEMENTS[next].name}`);
      this.app.pixelFX.spawn('transitions/diamond-wipe', {
        id: `element-transition-${Date.now()}`,
        x: this.camera.x + 240,
        y: this.camera.y + 135,
        layer: 'front',
        priority: 3,
        z: 100,
        skipBack: true,
        ttl: 1.8,
        seed: Object.keys(GameConfig.ELEMENTS).indexOf(next) + 71
      });
    }
    if (input.wasPressedAny('KeyJ', 'KeyZ')) {
      this.combat.performBasicAttack(this.player, this.enemies, this.camera);
    }
    if (input.wasPressedAny('KeyK', 'KeyX')) {
      this.combat.performElementalSkill(this.player, this.enemies, this.camera);
    }
    if (input.wasPressedAny('KeyE')) {
      this._handleInteract();
    }

    this.player.update(dt, input, this.worldWidth, this.colliders);
    this.camera.follow(this.player, dt);
    this.combat.update(dt);

    for (const enemy of this.enemies) {
      const evt = enemy.update(dt, this.player);
      if (evt?.type === 'enemy_attack') {
        const dmg = Math.max(1, evt.damage - this.player.saveState.def);
        this.player.saveState.hp = Math.max(10, this.player.saveState.hp - dmg);
        this.combat.spawnDamageText(this.player.x, this.player.y - 22, `-${dmg}`, '#f43f5e');
      }
    }
  }

  _handleInteract() {
    // 1. Kiểm tra NPC
    for (const npc of NPC_CATALOG) {
      if (IsoDepthEngine.overlaps25D(this.player, npc, 32, 20, 30)) {
        this.quests.interactNPC(this.player, npc, this.crafting, this.arena, this.enemies);
        return;
      }
    }
    // 2. Kiểm tra Tài nguyên
    for (const node of this.resourceNodes) {
      if (node.hp > 0 && IsoDepthEngine.overlaps25D(this.player, node, 30, 18, 30)) {
        if (this.crafting.gatherResource(this.player, node)) {
          this.app.pixelFX.spawn('pickups/collect-burst', {
            id: `gather-${node.id}-${Date.now()}`,
            x: node.x,
            y: node.y - 8,
            layer: 'front',
            priority: 1,
            ttl: 0.8,
            seed: node.hp + 27
          });
        }
        return;
      }
    }
    // 3. Kiểm tra Cổng Hầm Ngục / Boss Server
    for (const gate of GATE_CATALOG) {
      if (IsoDepthEngine.overlaps25D(this.player, gate, 36, 22, 30)) {
        if (this.dungeon.enterGate(this.player, gate, this.enemies)) {
          this.app.pixelFX.spawn('transitions/diamond-wipe', {
            id: `gate-${gate.id}-${Date.now()}`,
            x: this.camera.x + 240,
            y: 135,
            layer: 'front',
            priority: 3,
            z: 100,
            skipBack: true,
            ttl: 1.8,
            seed: gate.x
          });
        }
        return;
      }
    }
  }

  enqueueRender(cmd, lighting, cameraOffset = this.camera.getOffset()) {
    const { dayNight, saveSystem, vulkan } = this.app;
    const sky = dayNight.getSkyState();
    lighting.setAmbientFromSky(sky.ambientDarkness);
    lighting.clearLights();

    const cam = cameraOffset;

    // Layer 0: Bầu trời phân dải Vulkan
    cmd.drawQuad({ x: 0, y: 0, w: 480, h: 75, color: sky.topColor, layer: 0 });
    cmd.drawQuad({ x: 0, y: 75, w: 480, h: 60, color: sky.bottomColor, layer: 0 });
    const biomes = ['wood', 'fire', 'water', 'metal'];
    const biomeIndex = Math.min(biomes.length - 1, Math.floor(this.player.x / (this.worldWidth / biomes.length)));
    const biome = biomes[Math.max(0, biomeIndex)];
    for (const [layerIndex, distance] of ['far', 'near'].entries()) {
      const backgroundId = `background.${biome}.${distance}`;
      const background = this.app.spriteAtlas?.get(backgroundId);
      const backgroundGroup = this.app.spriteAtlas?.getBackground(backgroundId);
      const layers = backgroundGroup?.layers || (background ? [{
        spriteId: background.id,
        width: background.metadata.frameWidth,
        height: background.metadata.frameHeight,
        parallaxSpeed: background.metadata.parallaxSpeed ?? 1
      }] : []);
      for (const [subLayerIndex, layer] of layers.entries()) {
        const sprite = this.app.spriteAtlas?.get(layer.spriteId);
        if (!sprite) continue;
        const width = layer.width || sprite.metadata.frameWidth;
        const height = layer.height || sprite.metadata.frameHeight;
        const parallaxSpeed = Number.isFinite(layer.parallaxSpeed)
          ? layer.parallaxSpeed
          : Number.isFinite(layer.relativeSpeed) ? layer.relativeSpeed : 1;
        const offset = ((cam.x * parallaxSpeed) % width + width) % width;
        const animation = sprite.metadata.animations?.idle ? 'idle' : null;
        for (let x = -offset - width; x < 480 + width; x += width) {
          cmd.drawSprite({
            id: sprite.id,
            x: x + width * sprite.metadata.anchor.x,
            y: height * sprite.metadata.anchor.y,
            w: width,
            h: height,
            animation,
            time: this.animationTime,
            frame: animation ? null : 0,
            depthY: 0.1 + layerIndex * 0.001 + subLayerIndex * 0.0001,
            layer: 0
          });
        }
      }
    }

    // Layer 1: Mặt đất 2.5D Lane + Hồ Câu Cá + Vòng Đấu Trường PvP
    cmd.drawQuad({ x: 0, y: 128, w: 480, h: 142, color: [0.11, 0.22, 0.16, 1], layer: 1 });
    const tileSize = 16;
    const firstTileX = Math.floor(cam.x / tileSize) * tileSize;
    for (let worldX = firstTileX; worldX < cam.x + 480; worldX += tileSize) {
      const column = Math.floor(worldX / tileSize);
      const tileBiomeIndex = Math.min(biomes.length - 1, Math.floor(Math.max(0, worldX + tileSize / 2) / (this.worldWidth / biomes.length)));
      const tileset = this.app.spriteAtlas?.get(`tileset.${biomes[tileBiomeIndex]}`);
      const left = worldX - cam.x;
      const enqueueTile = (category, seed, top) => {
        if (!tileset) return false;
        const frames = animationFrames(tileset.metadata.animations?.[category]);
        if (!frames.length) return false;
        const frame = frames[Math.abs(seed) % frames.length];
        const anchor = tileset.metadata.anchor;
        return cmd.drawSprite({
          id: tileset.id,
          x: left + tileSize * anchor.x,
          y: top + tileSize * anchor.y,
          w: tileSize,
          h: tileSize,
          frame,
          layer: 1
        });
      };

      const wallFrames = animationFrames(tileset?.metadata.animations?.wall);
      if (wallFrames.length && (column + tileBiomeIndex) % 4 !== 3) {
        enqueueTile('wall', column + tileBiomeIndex, 120);
      }
      for (let y = 136; y < 270; y += tileSize) {
        const row = Math.floor(y / tileSize);
        const variation = column * 7 + row * 13 + tileBiomeIndex * 3;
        if (!enqueueTile('ground', variation, y)) {
          const color = Math.abs(variation) % 3 === 0
            ? [0.13, 0.25, 0.17, 1]
            : Math.abs(variation) % 3 === 1
              ? [0.10, 0.21, 0.15, 1]
              : [0.11, 0.23, 0.16, 1];
          cmd.drawQuad({ x: left, y, w: tileSize, h: tileSize, color, layer: 1 });
        }
        if (Math.abs(variation) % 7 === 0) enqueueTile('detail', variation, y);
        if (y >= 232 && Math.abs(column + row * 5 + tileBiomeIndex) % 13 === 0) {
          enqueueTile('feature', column + row, y);
        }
      }
    }
    // Bến hồ câu cá (X: 560..670)
    cmd.drawQuad({ x: 560 - cam.x, y: 172, w: 110, h: 55, color: [0.06, 0.36, 0.58, 1], layer: 1 });
    // Vòng Đấu Trường PvP (X: 810..930)
    cmd.drawQuad({ x: 810 - cam.x, y: 148, w: 120, h: 68, color: [0.35, 0.11, 0.18, 1], layer: 1 });

    // Layer 2: Tài nguyên, NPC, Cổng, Đồng đội Co-op, Quái vật & Người chơi
    for (const node of this.resourceNodes) {
      if (node.hp <= 0) continue;
      const sx = Math.round(node.x - cam.x);
      const sy = Math.round(node.y - cam.y);
      const propNames = {
        TREE: ['tree_intact', 'tree_depleted'],
        ORE: ['ore_intact', 'ore_depleted'],
        CRYSTAL: ['elemental_rock_intact', 'elemental_rock_depleted']
      }[node.kind] || [];
      const propId = this.app.spriteAtlas?.find([
        `prop.${node.id}`, 'props.resources',
        ...(node.kind === 'TREE' ? ['prop.tree'] : node.kind === 'ORE' ? ['prop.ore', 'prop.ore_vein'] : ['prop.crystal', 'prop.crystal_node'])
      ])?.id;
      const prop = propId && this.app.spriteAtlas.get(propId);
      const propScale = IsoDepthEngine.getPerspectiveScale(node.y);
      const propAnimationName = node.hp < 3 ? propNames[1] : propNames[0];
      const propAnimation = prop?.metadata.animations?.[propAnimationName] ? propAnimationName : null;
      const renderedProp = prop && cmd.drawSprite({
        id: propId,
        x: sx,
        y: sy,
        w: prop.metadata.frameWidth * propScale,
        h: prop.metadata.frameHeight * propScale,
        animation: propAnimation,
        frame: propAnimation ? null : ({ TREE: 0, ORE: 1, CRYSTAL: 2 }[node.kind] ?? 0),
        depthY: node.y,
        layer: 2
      });
      if (!renderedProp) {
        cmd.drawQuad({ x: sx - 7, y: sy - 16, w: 14, h: 16, color: node.color, depthY: node.y, layer: 2 });
        if (node.kind === 'TREE') {
          cmd.drawQuad({ x: sx - 2, y: sy - 24, w: 4, h: 10, color: [0.28, 0.16, 0.08, 1], depthY: node.y - 0.02, layer: 2 });
          cmd.drawQuad({ x: sx - 10, y: sy - 34, w: 20, h: 16, color: [0.12, 0.38, 0.18, 1], depthY: node.y, layer: 2 });
        } else if (node.kind === 'ORE') {
          cmd.drawQuad({ x: sx - 8, y: sy - 21, w: 16, h: 9, color: [0.28, 0.33, 0.4, 1], depthY: node.y, layer: 2 });
          cmd.drawQuad({ x: sx - 3, y: sy - 22, w: 3, h: 3, color: [0.74, 0.85, 0.92, 1], depthY: node.y + 0.01, layer: 2 });
        } else {
          cmd.drawQuad({ x: sx - 6, y: sy - 26, w: 12, h: 20, color: node.color, depthY: node.y, layer: 2 });
        }
      }
    }

    for (const npc of NPC_CATALOG) {
      const sx = Math.round(npc.x - cam.x);
      const sy = Math.round(npc.y - cam.y);
      this._enqueueNpc(cmd, npc, sx, sy);
      if (sx < -56 || sx > 536) continue;
      cmd.drawUI((uctx) => {
        const labelX = Math.max(58, Math.min(422, sx));
        uctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
        uctx.fillRect(labelX - 56, sy - 48, 112, 18);
        uctx.strokeStyle = '#63827a';
        uctx.strokeRect(labelX - 55.5, sy - 47.5, 111, 17);
        uctx.textAlign = 'center';
        uctx.fillStyle = '#f6c45b';
        uctx.font = 'bold 7px "Courier New", monospace';
        uctx.fillText(npc.name, labelX, sy - 39);
        uctx.fillStyle = '#a9b58a';
        uctx.font = '6px "Courier New", monospace';
        uctx.fillText(`[E] ${npc.role}`, labelX, sy - 32);
      });
    }

    for (const gate of GATE_CATALOG) {
      const sx = Math.round(gate.x - cam.x);
      const sy = Math.round(gate.y - cam.y);
      const gateId = this.app.spriteAtlas?.find([
        `prop.${gate.id}`,
        'props.gates',
        gate.type === 'boss_server' ? 'prop.gate_raid' : 'prop.gate_dungeon',
        `gate.${gate.id}`
      ])?.id;
      const gateSprite = gateId && this.app.spriteAtlas.get(gateId);
      const gateAnimationCandidates = gate.type === 'boss_server'
        ? ['server_boss_gate', 'raid', 'boss', 'gate_raid', 'boss_gate']
        : ['dungeon', 'gate_dungeon', 'dungeon_gate'];
      const gateAnimation = gateAnimationCandidates.find((name) => gateSprite?.metadata.animations?.[name]) || null;
      const gateHeight = gateSprite ? gateSprite.metadata.frameHeight : 36;
      const gateWidth = gateSprite
        ? gateHeight * gateSprite.metadata.frameWidth / gateSprite.metadata.frameHeight
        : 28;
      const renderedGate = gateSprite && cmd.drawSprite({
        id: gateId,
        x: sx,
        y: sy,
        w: gateWidth,
        h: gateHeight,
        animation: gateAnimation,
        frame: gateAnimation ? null : (gate.type === 'boss_server' ? 1 : 0),
        depthY: gate.y,
        layer: 2
      });
      if (!renderedGate) {
        cmd.drawQuad({ x: sx - 14, y: sy - 36, w: 28, h: 36, color: gate.color, depthY: gate.y, layer: 2 });
      }
      lighting.addPointLight({ x: sx, y: sy - 18, radius: 90, intensity: 1.1, rgb: gate.color.slice(0, 3) });
      cmd.drawUI((uctx) => {
        uctx.fillStyle = '#e9d5ff';
        uctx.font = 'bold 6px "Courier New", monospace';
        uctx.textAlign = 'center';
        uctx.fillText(`[E] ${gate.name}`, sx, sy - 41);
      });
    }

    this.netSync.enqueueRender(cmd, cam);
    for (const enemy of this.enemies) enemy.enqueueRender(cmd, lighting, cam);
    this.player.enqueueRender(cmd, lighting, cam);

    // Layer 3: UI & Minigames
    this.combat.enqueueUI(cmd, cam);
    this.fishing.enqueueUI(cmd);
    const activeQuestDone = saveSystem.state.quests.completed.includes('q_gather_1');
    this.hud.enqueueRender(cmd, {
      saveState: saveSystem.state,
      dayNight,
      vulkanContext: vulkan,
      activeQuestDone,
      inventoryOpen: this.inventoryOpen,
      touchMode: this.app.input.touchEnabled
    });
  }

  _syncAmbientEffects() {
    const fx = this.app.pixelFX;
    const elem = this.player.saveState.element;
    if (elem !== this.lastAmbientElement) {
      fx.stopByTag('elemental-ambience');
      const setup = {
        FIRE: ['fire/campfire', 286, 172],
        WATER: ['water/ripples', 610, 190],
        WOOD: ['weather/falling-leaves', this.player.x + 100, this.player.y - 6],
        LIGHTNING: ['lightning/spark-arc', 975, 152]
      }[elem];
      if (setup) {
        fx.spawn(setup[0], {
          id: `ambient-${elem}`, tag: 'elemental-ambience',
          x: setup[1], y: setup[2], layer: 'back', priority: -1,
          seed: elem.length * 19, ttl: elem === 'WOOD' ? 8 : undefined
        });
      }
      this.lastAmbientElement = elem;
    }

    const night = this.app.dayNight.getSkyState().phase === 'NIGHT';
    if (night !== this.lastNightState) {
      fx.stopByTag('night-ambience');
      if (night) {
        fx.spawn('weather/fireflies', {
          id: 'night-fireflies', tag: 'night-ambience',
          x: this.camera.x + 240, y: 170, layer: 'back',
          priority: 0, skipBack: true, seed: 812
        });
      }
      this.lastNightState = night;
    }
  }

  _enqueueNpc(cmd, npc, sx, sy) {
    const npcSprite = this.app.spriteAtlas?.find([
      `npc.${npc.id}`,
      ({
        npc_elder: 'npc.elder_sol',
        npc_smith: 'npc.smith_vulcan',
        npc_fisher: 'npc.fisher_kai',
        npc_arena: 'npc.arena_lyra'
      })[npc.id],
      npc.id,
      `npc.${npc.id.replace(/^npc_/, '')}`
    ]);
    if (npcSprite && cmd.drawSprite({
      id: npcSprite.id,
      x: sx,
      y: sy,
      scale: IsoDepthEngine.getPerspectiveScale(npc.y),
      animation: npcSprite.metadata.animations?.idle ? 'idle' : null,
      time: this.animationTime,
      depthY: npc.y,
      layer: 2
    })) return;

    const base = npc.color;
    cmd.drawQuad({ x: sx - 5, y: sy - 18, w: 10, h: 18, color: [0.12, 0.16, 0.23, 1], depthY: npc.y, layer: 2 });
    cmd.drawQuad({ x: sx - 4, y: sy - 17, w: 8, h: 9, color: base, depthY: npc.y + 0.01, layer: 2 });
    cmd.drawQuad({ x: sx - 3, y: sy - 24, w: 6, h: 7, color: [0.86, 0.64, 0.45, 1], depthY: npc.y + 0.02, layer: 2 });
    cmd.drawQuad({ x: sx - 4, y: sy - 25, w: 8, h: 3, color: [0.18, 0.13, 0.12, 1], depthY: npc.y + 0.03, layer: 2 });
  }
}
