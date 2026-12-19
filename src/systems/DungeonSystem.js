import { Enemy25D } from '../entities/Enemy25D.js';

/**
 * Hệ thống Hầm Ngục (PvE Dungeon) & Sự Kiện Boss Server Toàn Thế Giới
 */
export class DungeonSystem {
  constructor(events) {
    this.events = events;
    this.worldBossActive = false;
    this.floor = 0;
    this.events.on('enemy:killed', (enemy) => {
      if (enemy.tier === 'server_boss') this.worldBossActive = false;
      if (enemy.dungeonFloor) this.floor = Math.max(this.floor, enemy.dungeonFloor);
    });
  }

  enterGate(player, gate, enemies) {
    if (gate.type === 'dungeon') {
      const activeMiniBoss = enemies.some((enemy) => enemy.tier === 'miniboss' && !enemy.isDead);
      if (activeMiniBoss) {
        player.say('Hầm ngục đang có Mini-Boss; hãy đánh bại nó trước.');
        return false;
      }
      const floor = this.floor + 1;
      player.say(`Tầng ${floor}: Vệ Binh Rừng xuất hiện!`);
      const boss = new Enemy25D({
        id: `dg_${Date.now()}_${floor}`,
        name: `Vệ Binh Rừng • Tầng ${floor}`,
        tier: 'miniboss',
        element: 'WOOD',
        x: gate.x - 45,
        y: 175,
        maxHp: 130 + floor * 24,
        atk: 16 + floor * 2,
        xp: 65 + floor * 8,
        gold: 55 + floor * 6
      });
      boss.dungeonFloor = floor;
      enemies.push(boss);
      this.events.emit('dungeon:entered', { floor });
      return true;
    } else if (gate.type === 'boss_server') {
      if (!this.worldBossActive) {
        this.worldBossActive = true;
        player.say('CẢNH BÁO: BOSS SERVER HƯ KHÔNG THỨC TỈNH!');
        enemies.push(
          new Enemy25D({ id: 'server_boss_void', name: 'CHÚA TỂ HƯ KHÔNG [WORLD BOSS]', tier: 'server_boss', element: 'LIGHTNING', x: gate.x - 60, y: 185, maxHp: 420, atk: 24, xp: 250, gold: 300 })
        );
        this.events.emit('worldboss:spawned', { id: 'server_boss_void' });
        return true;
      } else {
        player.say('Boss Server đã xuất hiện gần cổng!');
        return false;
      }
    }
    return false;
  }
}
