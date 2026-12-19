import { GameConfig } from '../config/GameConfig.js';
import { IsoDepthEngine } from '../core/IsoDepthEngine.js';
import { getCharacter } from '../data/CharacterCatalog.js';

/**
 * Hệ thống chiến đấu thời gian thực 2.5D + Phản ứng 4 Nguyên Tố (Hỏa, Thủy, Mộc, Lôi)
 */
export class CombatSystem {
  constructor(events, audio) {
    this.events = events;
    this.audio = audio;
    this.floatingTexts = [];
  }

  performBasicAttack(player, enemies, camera) {
    if (player.attackTimer > 0) return;
    player.attackTimer = 0.24;
    player.comboStep = (player.comboStep % 3) + 1;
    this.audio.playTone(320 + player.comboStep * 60, 0.06, 'sawtooth');

    const multiplier = player.comboStep === 3 ? 1.45 : 1.0;
    const baseDmg = player.saveState.atk * multiplier;

    let hitAny = false;
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const inFront = (enemy.x - player.x) * player.facing >= -6;
      if (inFront && IsoDepthEngine.overlaps25D(player, enemy, 34, 16, 26)) {
        const dealt = enemy.takeDamage(baseDmg, player.facing);
        hitAny = true;
        this._spawnFx(player, 'pickups/collect-burst', enemy.x, enemy.y - 6, 1, 0.6);
        this.spawnDamageText(enemy.x, enemy.y - 20, `-${dealt}`, '#facc15');
        camera.shake(player.comboStep === 3 ? 4 : 2, 0.12);
        if (enemy.isDead) this._onEnemyDefeated(player, enemy);
      }
    }
    if (!hitAny) this._spawnFx(player, 'lightning/spark-arc', player.x + player.facing * 20, player.y - 12, 0, 0.2);
  }

  performElementalSkill(player, enemies, camera) {
    if (player.skillCooldown > 0 || player.saveState.stamina < 25) return;
    player.saveState.stamina -= 25;
    player.skillCooldown = 2.5;
    player.attackTimer = 0.32;
    this.audio.playTone(540, 0.14, 'triangle');
    camera.shake(5, 0.22);

    const elemKey = player.saveState.element;
    const elem = GameConfig.ELEMENTS[elemKey];
    const character = getCharacter(player.saveState.characterId);
    const skillDmg = player.saveState.atk * character.skillMultiplier;
    const skillEffects = {
      FIRE: 'fire/torch',
      WATER: 'water/splash',
      WOOD: 'nature/leaf-storm',
      LIGHTNING: 'lightning/spark-arc'
    };
    this._spawnFx(player, skillEffects[elemKey], player.x + player.facing * 18, player.y - 8, 2, 0.9);

    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      if (IsoDepthEngine.overlaps25D(player, enemy, 68, 28, 36)) {
        const { dealt, reaction } = enemy.takeElementalDamage(skillDmg, elemKey, player.facing);
        this.spawnDamageText(
          enemy.x,
          enemy.y - 26,
          reaction ? `REACTION -${dealt}!` : `${character.skillName.toUpperCase()} -${dealt}!`,
          reaction ? '#facc15' : elem.color
        );
        if (enemy.isDead) this._onEnemyDefeated(player, enemy);
      }
    }
  }

  _onEnemyDefeated(player, enemy) {
    player.saveState.gold += enemy.gold;
    player.saveState.xp += enemy.xp;
    this.spawnDamageText(enemy.x, enemy.y - 32, `+${enemy.xp}XP +${enemy.gold}G`, '#4ade80');
    if (player.saveState.xp >= player.saveState.nextXp) {
      player.saveState.xp -= player.saveState.nextXp;
      player.saveState.level += 1;
      player.saveState.nextXp = Math.round(player.saveState.nextXp * 1.35);
      player.saveState.maxHp += 20;
      player.saveState.hp = player.saveState.maxHp;
      player.saveState.atk += 4;
      player.say('LEVEL UP!');
      this.events.emit('player:level-up', {
        level: player.saveState.level,
        nextXp: player.saveState.nextXp
      });
    }
    this.events.emit('enemy:killed', enemy);
    if (enemy.tier === 'server_boss') {
      player.saveState.inventory.boss_core = (player.saveState.inventory.boss_core || 0) + 1;
      player.say('BOSS HẠ GỤC! Nhận Lõi Hư Không.');
    }
    this._spawnFx(player, 'pickups/collect-burst', enemy.x, enemy.y - 8, 2, 0.8);
  }

  _spawnFx(player, effect, x, y, priority, ttl) {
    this.pixelFX?.spawn(effect, {
      id: `combat-${effect}-${Math.floor(performance.now())}`,
      x,
      y,
      layer: 'front',
      priority,
      ttl,
      seed: Math.floor(performance.now())
    });
  }

  spawnDamageText(x, y, text, color) {
    this.floatingTexts.push({ x, y, text, color, timer: 0.95 });
  }

  update(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 18 * dt;
      ft.timer -= dt;
      if (ft.timer <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  enqueueUI(cmd, cameraOffset) {
    cmd.drawUI((uctx) => {
      uctx.font = 'bold 8px "Courier New", monospace';
      uctx.textAlign = 'center';
      for (const ft of this.floatingTexts) {
        uctx.fillStyle = ft.color;
        uctx.fillText(ft.text, Math.round(ft.x - cameraOffset.x), Math.round(ft.y - cameraOffset.y));
      }
    });
  }
}
