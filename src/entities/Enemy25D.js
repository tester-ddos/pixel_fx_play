import { GameConfig } from '../config/GameConfig.js';
import { IsoDepthEngine } from '../core/IsoDepthEngine.js';

export class Enemy25D {
  constructor({ id, name, tier = 'normal', element = 'WOOD', x, y, maxHp = 60, atk = 10, xp = 25, gold = 20 }) {
    this.id = id;
    this.name = name;
    this.tier = tier; // normal | miniboss | server_boss | pvp_bot
    this.element = element;
    this.x = x;
    this.y = y;
    this.z = 0;
    this.homeX = x;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.atk = atk;
    this.xp = xp;
    this.gold = gold;
    this.speed = tier === 'server_boss' ? 36 : tier === 'pvp_bot' ? 78 : 48;
    this.attackCooldown = 0;
    this.hurtTimer = 0;
    this.isDead = false;
    this.animationTime = 0;
    this.isMoving = false;
    this.direction = 'front';
  }

  takeDamage(amount, knockDir = 1) {
    if (this.isDead) return 0;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtTimer = 0.15;
    if (this.tier !== 'server_boss') this.x += knockDir * 6;
    if (this.hp <= 0) this.isDead = true;
    return dmg;
  }

  takeElementalDamage(amount, element, knockDir = 1) {
    const weakness = {
      FIRE: 'WOOD',
      WATER: 'FIRE',
      WOOD: 'WATER',
      LIGHTNING: 'WATER'
    }[element];
    const reaction = this.element === weakness;
    const dealt = this.takeDamage(amount * (reaction ? 1.35 : 1), knockDir);
    return { dealt, reaction };
  }

  update(dt, player) {
    if (this.isDead) return null;
    this.animationTime += dt;
    this.isMoving = false;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    const aggro = this.tier === 'server_boss' ? 260 : 145;

    if (dist < aggro) {
      if (dist > 22) {
        this.isMoving = true;
        if (Math.abs(dx) >= Math.abs(dy)) this.direction = dx < 0 ? 'left' : 'right';
        else this.direction = dy < 0 ? 'back' : 'front';
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * (this.speed * 0.75) * dt;
      } else if (this.attackCooldown <= 0) {
        this.attackCooldown = 1.25;
        return { type: 'enemy_attack', damage: this.atk, source: this };
      }
    }
    return null;
  }

  enqueueRender(cmd, lighting, cameraOffset) {
    if (this.isDead) return;
    const { sx, sy, groundY, scale } = IsoDepthEngine.worldToScreen(this.x, this.y, this.z, cameraOffset);
    const baseW = this.tier === 'server_boss' ? 32 : this.tier === 'miniboss' ? 20 : 14;
    const baseH = this.tier === 'server_boss' ? 38 : this.tier === 'miniboss' ? 24 : 15;
    let w = Math.round(baseW * scale);
    let h = Math.round(baseH * scale);
    const elem = GameConfig.ELEMENTS[this.element] || GameConfig.ELEMENTS.WOOD;
    const species = this.tier === 'server_boss' ? ['enemy.void_overlord_boss', 'enemy.void_boss', 'enemy.server_boss']
      : this.tier === 'miniboss' ? ['enemy.lightning_golem', 'enemy.golem_lightning', 'enemy.miniboss']
        : this.tier === 'pvp_bot' ? ['enemy.pvp_shadow_duelist', 'enemy.pvp_bot']
          : this.element === 'WOOD' ? ['enemy.wood_slime', 'enemy.slime_wood']
            : this.element === 'FIRE' ? ['enemy.fire_spirit', 'enemy.spirit_fire']
              : [`enemy.${this.element.toLowerCase()}`];
    const spriteId = cmd.spriteAtlas?.find([`enemy.${this.id}`, ...species])?.id;
    const sprite = spriteId ? cmd.spriteAtlas.get(spriteId) : null;
    if (sprite) {
      w = Math.round(sprite.metadata.frameWidth * scale);
      h = Math.round(sprite.metadata.frameHeight * scale);
    }

    cmd.drawQuad({
      x: sx - w * 0.5, y: groundY - 2, w, h: 4,
      color: [0.02, 0.03, 0.06, 0.5], depthY: this.y - 0.1, layer: 2
    });

    const bodyColor = this.hurtTimer > 0 ? [1, 1, 1, 1] : [...elem.lightRgb, 1];
    const animationAction = this.isMoving ? 'walk' : 'idle';
    const animationDirections = this.direction === 'front' ? ['front', 'down']
      : this.direction === 'back' ? ['back', 'up']
        : [this.direction, 'side'];
    const animationNames = [
      ...animationDirections.map((direction) => `${animationAction}_${direction}`),
      animationAction
    ];
    const animation = animationNames.find((name) => sprite?.metadata.animations?.[name]) || null;
    const spriteScale = scale;
    const renderedSprite = sprite && cmd.drawSprite({
      id: sprite.id,
      x: sx,
      y: sy,
      w: sprite.metadata.frameWidth * spriteScale,
      h: sprite.metadata.frameHeight * spriteScale,
      animation,
      time: this.animationTime,
      color: this.hurtTimer > 0 ? [1.35, 1.35, 1.35, 1] : [1, 1, 1, 1],
      depthY: this.y,
      flipX: this.direction === 'left'
    });

    if (!renderedSprite && this.tier === 'server_boss') {
      cmd.drawQuad({ x: sx - w * 0.5, y: sy - h, w, h, color: [0.18, 0.09, 0.32, 1], depthY: this.y, layer: 2 });
      cmd.drawQuad({ x: sx - w * 0.32, y: sy - h + 5, w: w * 0.64, h: h * 0.62, color: bodyColor, depthY: this.y + 0.01, layer: 2 });
      cmd.drawQuad({ x: sx - 3, y: sy - h + 13, w: 6, h: 5, color: [1, 0.94, 0.62, 1], depthY: this.y + 0.02, layer: 2 });
      cmd.drawQuad({ x: sx - w * 0.64, y: sy - h + 4, w: 8, h: 5, color: [0.38, 0.16, 0.6, 1], depthY: this.y - 0.01, layer: 2 });
      cmd.drawQuad({ x: sx + w * 0.38, y: sy - h + 4, w: 8, h: 5, color: [0.38, 0.16, 0.6, 1], depthY: this.y - 0.01, layer: 2 });
    } else if (!renderedSprite && this.element === 'WOOD') {
      cmd.drawQuad({ x: sx - w * 0.5, y: sy - h * 0.68, w, h: h * 0.68, color: bodyColor, depthY: this.y, layer: 2 });
      cmd.drawQuad({ x: sx - w * 0.36, y: sy - h * 0.83, w: w * 0.72, h: h * 0.28, color: [0.43, 0.75, 0.32, 1], depthY: this.y + 0.01, layer: 2 });
      cmd.drawQuad({ x: sx - w * 0.22, y: sy - h * 0.55, w: 2, h: 2, color: [0.04, 0.12, 0.08, 1], depthY: this.y + 0.02, layer: 2 });
      cmd.drawQuad({ x: sx + w * 0.12, y: sy - h * 0.55, w: 2, h: 2, color: [0.04, 0.12, 0.08, 1], depthY: this.y + 0.02, layer: 2 });
    } else if (!renderedSprite) {
      cmd.drawQuad({ x: sx - w * 0.5, y: sy - h, w, h, color: bodyColor, depthY: this.y, layer: 2 });
      cmd.drawQuad({ x: sx - w * 0.26, y: sy - h * 0.68, w: 3, h: 3, color: [0.1, 0.04, 0.12, 1], depthY: this.y + 0.01, layer: 2 });
      cmd.drawQuad({ x: sx + w * 0.08, y: sy - h * 0.68, w: 3, h: 3, color: [0.1, 0.04, 0.12, 1], depthY: this.y + 0.01, layer: 2 });
    }

    if (this.tier === 'server_boss' || this.tier === 'miniboss') {
      lighting.addPointLight({
        x: sx, y: sy - h * 0.5, radius: 95, intensity: 1.15, rgb: elem.lightRgb
      });
    }

    cmd.drawUI((uctx) => {
      const barW = Math.max(20, w + 6);
      const ratio = this.hp / this.maxHp;
      uctx.fillStyle = '#0f172a';
      uctx.fillRect(sx - barW / 2, sy - h - 7, barW, 3);
      uctx.fillStyle = '#ef4444';
      uctx.fillRect(sx - barW / 2, sy - h - 7, Math.round(barW * ratio), 3);
      uctx.fillStyle = '#e2e8f0';
      uctx.font = '6px "Courier New", monospace';
      uctx.textAlign = 'center';
      uctx.fillText(this.name, sx, sy - h - 10);
    });
  }
}
