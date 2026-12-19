import { GameConfig } from '../config/GameConfig.js';
import { getCharacter } from '../data/CharacterCatalog.js';

export class HUD {
  enqueueRender(cmd, {
    saveState, dayNight, vulkanContext, activeQuestDone, inventoryOpen = false, touchMode = false
  }) {
    const elem = GameConfig.ELEMENTS[saveState.element] || GameConfig.ELEMENTS.FIRE;
    const character = getCharacter(saveState.characterId);

    cmd.drawUI((uctx, spriteAtlas) => {
      // Bảng chỉ số góc trái trên
      uctx.fillStyle = 'rgba(9, 13, 22, 0.82)';
      uctx.fillRect(6, 6, 146, 40);
      uctx.strokeStyle = '#334155';
      uctx.strokeRect(6.5, 6.5, 145, 39);

      // Thanh HP
      const healthIcon = spriteAtlas?.resolve('ui.icons', null, 0, 9);
      if (healthIcon) spriteAtlas.drawFrame(uctx, healthIcon, 4, 11, 8, 8);
      uctx.fillStyle = '#1e293b';
      uctx.fillRect(12, 12, 84, 6);
      uctx.fillStyle = '#ef4444';
      uctx.fillRect(12, 12, Math.round(84 * (saveState.hp / saveState.maxHp)), 6);

      // Thanh Stamina
      uctx.fillStyle = '#1e293b';
      uctx.fillRect(12, 21, 84, 5);
      uctx.fillStyle = '#38bdf8';
      uctx.fillRect(12, 21, Math.round(84 * (saveState.stamina / saveState.maxStamina)), 5);

      uctx.fillStyle = '#f8fafc';
      uctx.font = 'bold 7px "Courier New", monospace';
      uctx.textAlign = 'left';
      uctx.fillText(`LV.${saveState.level} | ATK:${saveState.atk} | ${saveState.gold}G`, 12, 36);

      // Huy hiệu Nguyên tố
      const elementIndex = { fire: 10, water: 11, wood: 12, lightning: 13 }[elem.id];
      const elementIcon = spriteAtlas?.resolve('ui.icons', null, 0, elementIndex ?? null);
      if (elementIcon) spriteAtlas.drawFrame(uctx, elementIcon, 101, 9, 8, 8);
      uctx.fillStyle = elem.color;
      uctx.fillText(`[Q] ${elem.name.toUpperCase()}`, elementIcon ? 111 : 102, 18);
      uctx.fillStyle = '#facc15';
      uctx.fillText(`PVP:${saveState.pvpRating}`, 102, 28);

      // Góc phải trên: Thời gian & Thông số Vulkan Render Pipeline
      uctx.fillStyle = 'rgba(9, 13, 22, 0.82)';
      uctx.fillRect(322, 6, 152, 34);
      uctx.fillStyle = '#38bdf8';
      uctx.textAlign = 'right';
      uctx.fillText(`${vulkanContext.backendName}`, 468, 15);
      uctx.fillStyle = '#e2e8f0';
      uctx.fillText(`TIME ${dayNight.getFormattedTime()} | BATCH: ${cmd.drawCallCount} DC`, 468, 25);
      uctx.fillStyle = activeQuestDone ? '#4ade80' : '#facc15';
      uctx.fillText(activeQuestDone ? 'QUEST: HOÀN THÀNH!' : 'QUEST: HẠ QUÁI / KHAI THÁC (2)', 468, 35);

      if (!touchMode) {
        uctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
        uctx.fillRect(6, 254, 468, 12);
        uctx.fillStyle = '#94a3b8';
        uctx.textAlign = 'center';
        uctx.font = '6px "Courier New", monospace';
        uctx.fillText(`[WASD] ĐI | [J] COMBO | [K] ${character.skillName.toUpperCase()} | [Q] HỆ | [E] DÙNG | [I] TÚI`, 240, 262);
      }

      if (inventoryOpen) {
        uctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
        uctx.fillRect(130, 62, 220, 150);
        uctx.strokeStyle = '#facc15';
        uctx.strokeRect(130.5, 62.5, 219, 149);
        uctx.fillStyle = '#facc15';
        uctx.textAlign = 'center';
        uctx.font = 'bold 10px "Courier New", monospace';
        uctx.fillText('TÚI ĐỒ & TRANG BỊ', 240, 78);
        uctx.textAlign = 'left';
        uctx.font = '8px "Courier New", monospace';
        const rows = [
          `Gỗ ${saveState.inventory.wood}  Quặng ${saveState.inventory.ore}  Tinh thạch ${saveState.inventory.crystal}`,
          `Thảo dược ${saveState.inventory.herb}  Lõi Hư Không ${saveState.inventory.boss_core}`,
          `Cá Chép ${saveState.fishCaught.fish_carp}  Cá Hồi ${saveState.fishCaught.fish_trout}`,
          `Cá Koi ${saveState.fishCaught.fish_koi}  Cá Rồng ${saveState.fishCaught.fish_dragon}`,
          `Vũ khí T${saveState.weaponTier}  Giáp T${saveState.armorTier || 0}`,
          'Nhấn [I] hoặc [E] để đóng'
        ];
        rows.forEach((text, index) => {
          uctx.fillStyle = index === rows.length - 1 ? '#94a3b8' : '#f8fafc';
          uctx.fillText(text, 148, 98 + index * 17);
        });
      }
    });
  }
}
