import { Enemy25D } from '../entities/Enemy25D.js';

/**
 * Hệ thống Đấu Trường PvP 1v1 & Tính Điểm Danh Vọng (Rank)
 */
export class ArenaPvpSystem {
  constructor(events) {
    this.events = events;
    this.events.on('enemy:killed', (enemy) => {
      if (enemy.tier === 'pvp_bot' && this.saveState) {
        this.saveState.pvpRating += 25;
      }
    });
  }

  init(saveState) {
    this.saveState = saveState;
  }

  spawnPvpDuelBot(player, enemies) {
    const exists = enemies.some((e) => !e.isDead && e.tier === 'pvp_bot');
    if (exists) {
      player.say('Đối thủ PvP đang ở trong đấu trường!');
      return;
    }
    player.say('KHIÊU CHIẾN PVP BẮT ĐẦU!');
    const bot = new Enemy25D({
      id: `pvp_${Date.now()}`,
      name: 'Đấu Sĩ Bóng Ảnh [PvP]',
      tier: 'pvp_bot',
      element: 'FIRE',
      x: player.x + 75,
      y: player.y,
      maxHp: 140,
      atk: 17,
      xp: 70,
      gold: 90
    });
    enemies.push(bot);
    this.events.emit('pvp:duel-started', { player: player.saveState.name, opponent: bot.name });
    return true;
  }
}
