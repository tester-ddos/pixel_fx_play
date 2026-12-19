import assert from 'node:assert/strict';
import { GameConfig } from '../src/config/GameConfig.js';
import { Camera } from '../src/core/Camera.js';
import { CommandBuffer } from '../src/graphics/vulkan/CommandBuffer.js';
import { IsoDepthEngine } from '../src/core/IsoDepthEngine.js';
import { EventSystem } from '../src/core/EventSystem.js';
import { SaveSystem } from '../src/data/SaveSystem.js';
import { Player25D } from '../src/entities/Player25D.js';
import { Enemy25D } from '../src/entities/Enemy25D.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { QuestSystem } from '../src/systems/QuestSystem.js';
import { CraftingSystem } from '../src/systems/CraftingSystem.js';
import { FishingSystem } from '../src/systems/FishingSystem.js';
import { DungeonSystem } from '../src/systems/DungeonSystem.js';
import { ArenaPvpSystem } from '../src/systems/ArenaPvpSystem.js';
import { NetworkSyncStub } from '../src/systems/NetworkSyncStub.js';
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/src/core/index.js';
import * as sparkArc from '../vendor/pixelfx/src/fx/lightning/spark-arc.js';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value)
};

const save = new SaveSystem();
assert.equal(save.state.level, 1);
save.state.inventory.wood = 7;
save.save();
assert.equal(new SaveSystem().state.inventory.wood, 7);

const events = new EventSystem();
const sounds = [];
const audio = { playTone: (...args) => sounds.push(args) };
const player = new Player25D(save.state);
const camera = new Camera({ worldWidth: 1920 });
const fxCalls = [];
const combat = new CombatSystem(events, audio);
combat.pixelFX = { spawn: (...args) => fxCalls.push(args) };
const enemy = new Enemy25D({ id: 'test-enemy', name: 'Test Slime', x: player.x + 18, y: player.y, maxHp: 80, xp: 10, gold: 5 });

combat.performBasicAttack(player, [enemy], camera);
assert.ok(enemy.hp < enemy.maxHp, 'basic attack damages a nearby enemy');
assert.equal(player.comboStep, 1);
player.attackTimer = 0;
combat.performBasicAttack(player, [enemy], camera);
player.attackTimer = 0;
combat.performBasicAttack(player, [enemy], camera);
assert.equal(player.comboStep, 3, 'basic attack advances a three-hit combo');
player.attackTimer = 0;
player.saveState.stamina = 100;
combat.performElementalSkill(player, [enemy], camera);
assert.equal(player.saveState.stamina, 75, 'elemental skill spends stamina');
assert.ok(fxCalls.length > 0, 'combat dispatches PixelFX effects');
const createSkillTrial = (characterId) => {
  const skillPlayer = new Player25D({ ...save.state, characterId, atk: 20, stamina: 100 });
  const target = new Enemy25D({
    id: `skill-${characterId}`, name: 'Skill target',
    x: skillPlayer.x + 10, y: skillPlayer.y, maxHp: 1000, element: 'WATER'
  });
  combat.performElementalSkill(skillPlayer, [target], camera);
  return target.maxHp - target.hp;
};
assert.ok(
  createSkillTrial('wayfarer_female') > createSkillTrial('traveler'),
  'Mira has a stronger named elemental skill than Kael'
);

const quests = new QuestSystem(events);
quests.init(save.state);
events.emit('resource:gathered', { resourceId: 'wood' });
events.emit('enemy:killed', { tier: 'normal' });
assert.equal(save.state.quests.activeId, 'q_forge_1');
const crafting = new CraftingSystem(events, audio);
assert.equal(crafting.craftWeaponUpgrade(player), true);
assert.equal(save.state.quests.activeId, 'q_fish_1');

let fishCaught = 0;
events.on('fish:caught', () => { fishCaught++; });
const fishing = new FishingSystem(events, audio);
player.x = 610;
assert.equal(fishing.toggle(player), true);
fishing.bobberPos = (fishing.targetZoneStart + fishing.targetZoneWidth / 2);
assert.equal(fishing.toggle(player), true);
assert.equal(fishCaught, 1);
assert.equal(save.state.quests.activeId, 'q_arena_1');

const arena = new ArenaPvpSystem(events);
arena.init(save.state);
const duelEnemies = [];
arena.spawnPvpDuelBot(player, duelEnemies);
assert.equal(duelEnemies[0].tier, 'pvp_bot');
duelEnemies[0].takeDamage(duelEnemies[0].hp);
events.emit('enemy:killed', duelEnemies[0]);
assert.equal(save.state.pvpRating, 1025);
assert.equal(save.state.quests.activeId, null);

const dungeon = new DungeonSystem(events);
const gate = { type: 'dungeon', x: 1180 };
const dungeonEnemies = [];
assert.equal(dungeon.enterGate(player, gate, dungeonEnemies), true);
assert.equal(dungeonEnemies[0].dungeonFloor, 1);
dungeonEnemies[0].takeDamage(dungeonEnemies[0].hp);
events.emit('enemy:killed', dungeonEnemies[0]);
assert.equal(dungeon.floor, 1);
const bossGate = { type: 'boss_server', x: 1720 };
assert.equal(dungeon.enterGate(player, bossGate, dungeonEnemies), true);
assert.equal(dungeonEnemies.at(-1).tier, 'server_boss');

const input = {
  isDownAny: (...codes) => codes.includes('KeyD'),
  isDown: () => false
};
player.x = 200;
player.update(0.1, input, 1920);
assert.ok(player.x > 200, 'player moves on the world X axis');
assert.equal(player.direction, 'right');
assert.ok(IsoDepthEngine.getPerspectiveScale(GameConfig.DEPTH.LANE_BOTTOM) > IsoDepthEngine.getPerspectiveScale(GameConfig.DEPTH.LANE_TOP));

const cmd = new CommandBuffer(2);
cmd.drawQuad({ x: 0, y: 0, w: 2, h: 2, layer: 2, depthY: 10 });
cmd.drawQuad({ x: 0, y: 0, w: 2, h: 2, layer: 2, depthY: 4 });
cmd.drawQuad({ x: 0, y: 0, w: 2, h: 2, layer: 2, depthY: 0 });
cmd.sortCommands();
assert.equal(cmd.quadCommands.length, 2);
assert.equal(cmd.quadCommands[0].depthY, 4, 'depth commands sort back-to-front');

const frame = createFrame(...sparkArc.meta.size);
const fx = createFx(sparkArc, { x: sparkArc.meta.origin[0], y: sparkArc.meta.origin[1], seed: 1 });
fx.update(1 / 60);
clearFrame(frame);
fx.draw(frame, 'front');
const pixels = composite(frame, new Uint8ClampedArray(frame.w * frame.h * 4), null);
assert.ok(pixels.some((value, index) => index % 4 === 3 && value > 0), 'vendored PixelFX module renders visible pixels');

const peers = new NetworkSyncStub();
peers.update(0.1);
assert.equal(peers.connected, false);
assert.equal(peers.roomId, null);
assert.equal(peers.localOnly, true);
assert.deepEqual(peers.remotePlayers, [], 'offline mode does not display fake remote peers');
assert.equal(peers.setChatMessage('peer_1', 'Hello'), false);
const reactionEnemy = new Enemy25D({ id: 'reaction', name: 'Wood Enemy', element: 'WOOD', x: 0, y: 0, maxHp: 80 });
assert.deepEqual(reactionEnemy.takeElementalDamage(20, 'FIRE'), { dealt: 27, reaction: true });

player.x = 280;
player.y = 152;
for (let i = 0; i < 20; i++) player.update(0.05, input, 1920, [{ x: 310, y: 152, radiusX: 13, radiusY: 9 }]);
assert.ok(player.x < 298, 'world collider blocks walking through a tree');
const followCamera = new Camera({ worldWidth: 1920 });
followCamera.follow({ x: 500 }, 0.2);
assert.ok(followCamera.x > 0, 'camera follows the player across the world');
assert.deepEqual(
  Object.values(GameConfig.GRAPHICS_PRESETS).map(({ maxEffects, effectBudget }) => [maxEffects, effectBudget]),
  [[3, 8], [8, 20], [16, 36], [24, 48]]
);

console.log('PASS save persistence, combat combo/skill, quest chain, crafting, fishing, dungeon, PvP, movement, depth sorting, PixelFX rendering, offline network stub');
