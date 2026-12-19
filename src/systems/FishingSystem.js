import { FISH_CATALOG } from '../data/WorldCatalog.js';

/**
 * Hệ thống Minigame Câu Cá tại bến cảng hồ nước (Phím F)
 */
export class FishingSystem {
  constructor(events, audio) {
    this.events = events;
    this.audio = audio;
    this.isFishing = false;
    this.bobberPos = 0;
    this.bobberDir = 1;
    this.targetZoneStart = 0.38;
    this.targetZoneWidth = 0.24;
    this.elapsed = 0;
  }

  toggle(player) {
    if (!this.isFishing) {
      if (Math.abs(player.x - 610) > 75) {
        player.say('Hãy lại gần Bến Hồ (X:610) để câu!');
        return false;
      }
      this.isFishing = true;
      this.bobberPos = 0.1;
      this.elapsed = 0;
      player.say('Đang thả câu... Nhấn [SPACE] khi vào vùng xanh!');
      return true;
    } else {
      // Kéo cần
      this.isFishing = false;
      const hit = this.bobberPos >= this.targetZoneStart && this.bobberPos <= this.targetZoneStart + this.targetZoneWidth;
      if (hit) {
        const roll = Math.random();
        const fish = roll > 0.985
          ? FISH_CATALOG[3]
          : roll > 0.84
            ? FISH_CATALOG[2]
            : roll > 0.55
              ? FISH_CATALOG[1]
              : FISH_CATALOG[0];
        player.saveState.fishCaught[fish.id] = (player.saveState.fishCaught[fish.id] || 0) + 1;
        player.saveState.gold += fish.gold;
        player.saveState.xp += fish.xp;
        this.audio.playTone(660, 0.15, 'triangle');
        player.say(`Câu được ${fish.name} (+${fish.gold}G)!`);
        this.events.emit('fish:caught', fish);
      } else {
        this.audio.playTone(180, 0.12, 'sawtooth');
        player.say('Cá tuột mất rồi!');
      }
      return true;
    }
  }

  update(dt) {
    if (!this.isFishing) return;
    this.elapsed += dt;
    if (this.elapsed > 20) {
      this.isFishing = false;
      this.audio.playTone(180, 0.12, 'sawtooth');
      return;
    }
    this.bobberPos += this.bobberDir * 1.15 * dt;
    if (this.bobberPos >= 1) {
      this.bobberPos = 1;
      this.bobberDir = -1;
    } else if (this.bobberPos <= 0) {
      this.bobberPos = 0;
      this.bobberDir = 1;
    }
  }

  enqueueUI(cmd) {
    if (!this.isFishing) return;
    cmd.drawUI((uctx) => {
      const bx = 160, by = 52, bw = 160, bh = 12;
      uctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      uctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      uctx.fillStyle = '#334155';
      uctx.fillRect(bx, by, bw, bh);

      // Vùng xanh thành công
      uctx.fillStyle = '#22c55e';
      uctx.fillRect(bx + bw * this.targetZoneStart, by, bw * this.targetZoneWidth, bh);

      // Con trỏ phao
      uctx.fillStyle = '#facc15';
      uctx.fillRect(bx + bw * this.bobberPos - 2, by - 2, 4, bh + 4);
    });
  }
}
