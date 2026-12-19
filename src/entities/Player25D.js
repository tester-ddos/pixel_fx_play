import { GameConfig } from '../config/GameConfig.js';
import { IsoDepthEngine } from '../core/IsoDepthEngine.js';
import { getCharacter } from '../data/CharacterCatalog.js';

export class Player25D {
  constructor(saveState) {
    this.saveState = saveState;
    this.x = 140;
    this.y = 185; // Depth lane Y
    this.z = 0;   // Jump height Z
    this.vz = 0;
    this.facing = 1;
    this.direction = 'front';
    this.speed = 115;
    this.animationTime = 0;
    this.isMoving = false;
    this.isRunning = false;
    this.isFishing = false;
    this.attackTimer = 0;
    this.skillCooldown = 0;
    this.comboStep = 0;
    this.chatBubble = null;
    this.chatTimer = 0;
  }

  say(text) {
    this.chatBubble = text;
    this.chatTimer = 3.0;
  }

  cycleElement() {
    const keys = Object.keys(GameConfig.ELEMENTS);
    const idx = keys.indexOf(this.saveState.element);
    this.saveState.element = keys[(idx + 1) % keys.length];
    return this.saveState.element;
  }

  jump() {
    if (this.z <= 0.1) {
      this.vz = 235;
    }
  }

  update(dt, input, worldWidth, colliders = []) {
    if (this.attackTimer > 0) this.attackTimer -= dt;
    if (this.skillCooldown > 0) this.skillCooldown -= dt;
    if (this.chatTimer > 0) {
      this.chatTimer -= dt;
      if (this.chatTimer <= 0) this.chatBubble = null;
    }

    // Hồi phục Stamina tự động
    this.saveState.stamina = Math.min(this.saveState.maxStamina, this.saveState.stamina + 14 * dt);

    let dx = 0;
    let dy = 0;
    if (typeof input.getMovementVector === 'function') {
      ({ x: dx, y: dy } = input.getMovementVector());
    } else {
      if (input.isDownAny('KeyA', 'ArrowLeft')) dx -= 1;
      if (input.isDownAny('KeyD', 'ArrowRight')) dx += 1;
      if (input.isDownAny('KeyW', 'ArrowUp')) dy -= 1;
      if (input.isDownAny('KeyS', 'ArrowDown')) dy += 1;
    }

    this.isMoving = dx !== 0 || dy !== 0;
    if (dx !== 0 && Math.abs(dx) >= Math.abs(dy)) {
      this.facing = dx > 0 ? 1 : -1;
      this.direction = dx > 0 ? 'right' : 'left';
    } else if (dy !== 0) {
      this.direction = dy > 0 ? 'front' : 'back';
    }
    const running = input.isDownAny('ShiftLeft', 'ShiftRight');
    this.isRunning = running && this.isMoving;
    const moveSpeed = this.speed * (running ? 1.45 : 1);
    this.animationTime += dt * (this.isMoving ? (running ? 13 : 9) : 1);
    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    const collidesAt = (x, y) => this.z < 12 && colliders.some((collider) => (
      Math.abs(x - collider.x) < (collider.radiusX ?? 11) &&
      Math.abs(y - collider.y) < (collider.radiusY ?? 9)
    ));
    const nextX = Math.max(20, Math.min(worldWidth - 20, this.x + dx * moveSpeed * dt));
    if (!collidesAt(nextX, this.y)) this.x = nextX;
    const nextY = Math.max(
      GameConfig.DEPTH.LANE_TOP,
      Math.min(GameConfig.DEPTH.LANE_BOTTOM, this.y + dy * (moveSpeed * 0.75) * dt)
    );
    if (!collidesAt(this.x, nextY)) this.y = nextY;

    // Vật lý trục Z (Nhảy 2.5D)
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= GameConfig.DEPTH.GRAVITY * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
      }
    }
  }

  enqueueRender(cmd, lighting, cameraOffset) {
    const { sx, sy, groundY, scale } = IsoDepthEngine.worldToScreen(this.x, this.y, this.z, cameraOffset);
    const unit = Math.max(1, Math.round(scale));
    const w = 12 * unit;
    const h = 18 * unit;
    const elem = GameConfig.ELEMENTS[this.saveState.element] || GameConfig.ELEMENTS.FIRE;
    const step = this.isMoving ? Math.floor(this.animationTime) % 2 : 0;
    const character = getCharacter(this.saveState.characterId);
    const spriteId = character.spriteId;
    const sprite = cmd.spriteAtlas?.get(spriteId);
    const action = this.isFishing ? 'fish'
      : this.skillCooldown > 2.2 ? 'skill'
        : this.attackTimer > 0 ? 'attack'
          : this.z > 0 ? 'jump'
            : this.isMoving ? (this.isRunning ? 'run' : 'walk') : 'idle';
    const directionNames = this.direction === 'front' ? ['front', 'down']
      : this.direction === 'back' ? ['back', 'up']
        : [this.direction, 'side'];
    const animationNames = [
      ...directionNames.map((direction) => `${action}_${direction}`),
      ...directionNames.map((direction) => `player_${action}_${direction}`),
      action,
      this.isMoving ? 'walk' : 'idle'
    ];
    const animation = animationNames.find((name) => sprite?.metadata.animations?.[name]) || null;
    const px = (offsetX, offsetY, partW, partH, color, depth = this.y) => {
      cmd.drawQuad({
        x: Math.round(sx - w / 2 + offsetX * unit),
        y: Math.round(sy - h + offsetY * unit),
        w: partW * unit,
        h: partH * unit,
        color,
        depthY: depth,
        layer: 2
      });
    };

    // Bóng đổ dưới mặt đất
    const spriteW = sprite ? sprite.metadata.frameWidth * scale : w;
    const spriteH = sprite ? sprite.metadata.frameHeight * scale : h;
    const shadowW = spriteW * 0.72;
    cmd.drawQuad({
      x: sx - shadowW * 0.5, y: groundY - 2, w: shadowW, h: 4,
      color: [0.02, 0.03, 0.06, 0.55], depthY: this.y - 0.1, layer: 2
    });

    const renderedSprite = cmd.drawSprite({
      id: spriteId,
      x: sx,
      y: sy,
      w: spriteW,
      h: spriteH,
      animation,
      time: this.animationTime,
      depthY: this.y,
      flipX: this.direction === 'left'
    });

    if (!renderedSprite) {
      const back = this.direction === 'back';
      const faceSide = this.direction === 'left' || this.direction === 'right';
      const skin = [0.92, 0.68, 0.47, 1];
      const hair = [0.16, 0.12, 0.15, 1];
      const tunic = [0.18, 0.39, 0.76, 1];
      const boots = [0.20, 0.16, 0.18, 1];
      px(3, 0, 6, 2, hair);
      px(2, 2, 8, 4, back ? hair : skin);
      px(2, 2, 8, 2, hair);
      if (!back && !faceSide) {
        px(4, 4, 1, 1, [0.06, 0.09, 0.14, 1]);
        px(7, 4, 1, 1, [0.06, 0.09, 0.14, 1]);
      } else if (!back) {
        px(this.direction === 'right' ? 8 : 3, 4, 1, 1, [0.06, 0.09, 0.14, 1]);
      }
      px(2, 6, 8, 7, tunic);
      px(5, 6, 2, 7, [...elem.lightRgb, 1]);
      px(1, 7, 2, 5, tunic);
      px(9, 7, 2, 5, tunic);
      px(3 + step, 13, 3, 3, boots);
      px(6 - step, 13, 3, 3, boots);
      px(3 + step, 16, 3, 2, boots);
      px(6 - step, 16, 3, 2, boots);
    }

    // Vệt kiếm khi tấn công
    if (this.attackTimer > 0) {
      const slashX = this.facing > 0 ? sx + spriteW * 0.5 : sx - spriteW * 0.5 - 18;
      cmd.drawQuad({
        x: slashX, y: sy - spriteH * 0.8, w: 18, h: 10,
        color: [...elem.lightRgb, 0.85], depthY: this.y + 0.1, layer: 2
      });
    }

    // Đèn điểm động (Vulkan Point Light) đi theo nhân vật
    lighting.addPointLight({
      x: sx, y: sy - spriteH * 0.5, radius: 75, intensity: 0.95, rgb: elem.lightRgb
    });

    // Tên & Chat Bubble trên lớp UI Overlay
    cmd.drawUI((uctx) => {
      uctx.fillStyle = '#f8fafc';
      uctx.font = 'bold 7px "Courier New", monospace';
      uctx.textAlign = 'center';
      uctx.fillText(`${this.saveState.name} Lv.${this.saveState.level}`, sx, sy - spriteH - 10);

      if (this.chatBubble) {
        uctx.font = '7px "Courier New", monospace';
        const maxWidth = 340;
        const lines = [];
        let line = '';
        for (const word of this.chatBubble.split(/\s+/)) {
          const candidate = line ? `${line} ${word}` : word;
          if (line && uctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
          } else {
            line = candidate;
          }
        }
        if (line) lines.push(line);
        const visibleLines = lines.slice(0, 3);
        const panelX = 60;
        const panelY = 48;
        const panelHeight = visibleLines.length * 9 + 5;
        uctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
        uctx.fillRect(panelX, panelY, 360, panelHeight);
        uctx.strokeStyle = '#f6c45b';
        uctx.strokeRect(panelX + 0.5, panelY + 0.5, 359, panelHeight - 1);
        uctx.fillStyle = '#f4f0d8';
        uctx.textAlign = 'center';
        visibleLines.forEach((text, index) => {
          uctx.fillText(text, 240, panelY + 10 + index * 9, maxWidth);
        });
      }
    });
  }
}
