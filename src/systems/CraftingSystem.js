/**
 * Hệ thống Khai Thác Tài Nguyên & Chế Tạo / Nâng Cấp Trang Bị tại Thợ Rèn Vulcan
 */
export class CraftingSystem {
  constructor(events, audio) {
    this.events = events;
    this.audio = audio;
  }

  gatherResource(player, node) {
    if (node.hp <= 0) return false;
    node.hp -= 1;
    const res = node.resourceId;
    player.saveState.inventory[res] = (player.saveState.inventory[res] || 0) + 1;
    this.audio.playTone(280, 0.07, 'square');
    player.say(node.hp > 0 ? `Đang khai thác ${res.toUpperCase()} (${node.hp} hit)` : `+1 ${res.toUpperCase()}`);
    this.events.emit('resource:gathered', { resourceId: res, nodeId: node.id, depleted: node.hp === 0 });
    return true;
  }

  craftWeaponUpgrade(player) {
    const inv = player.saveState.inventory;
    if ((inv.wood || 0) >= 2 && (inv.ore || 0) >= 1 && player.saveState.gold >= 40) {
      inv.wood -= 2;
      inv.ore -= 1;
      player.saveState.gold -= 40;
      player.saveState.weaponTier += 1;
      player.saveState.atk += 7;
      this.audio.playTone(720, 0.16, 'triangle');
      player.say(`Rèn Vũ Khí Cấp ${player.saveState.weaponTier} (+7 ATK)!`);
      this.events.emit('equipment:crafted', 'weapon');
      return true;
    }
    player.say('Cần 2 Gỗ + 1 Quặng + 40G để rèn!');
    return false;
  }

  craftArmorUpgrade(player) {
    const inv = player.saveState.inventory;
    if ((inv.ore || 0) >= 2 && (inv.crystal || 0) >= 1 && player.saveState.gold >= 60) {
      inv.ore -= 2;
      inv.crystal -= 1;
      player.saveState.gold -= 60;
      player.saveState.armorTier = (player.saveState.armorTier || 0) + 1;
      player.saveState.def += 4;
      player.saveState.maxHp += 15;
      player.saveState.hp = Math.min(player.saveState.maxHp, player.saveState.hp + 15);
      this.audio.playTone(560, 0.18, 'triangle');
      player.say(`Giáp Cấp ${player.saveState.armorTier}! +4 DEF`);
      this.events.emit('equipment:crafted', 'armor');
      return true;
    }
    player.say('Cần 2 Quặng + 1 Tinh Thạch + 60G để rèn giáp!');
    return false;
  }
}
