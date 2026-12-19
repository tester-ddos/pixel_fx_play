/**
 * Khung sườn đồng bộ Multiplayer Co-op / Shared World (Sẵn sàng nối WebSocket Server)
 */
export class NetworkSyncStub {
  constructor() {
    this.connected = false;
    this.roomId = 'ASIA-01';
    this.remotePlayers = [
      { id: 'peer_1', name: 'Aira [Co-op]', x: 260, y: 172, dir: 1, message: 'Welcome!', messageTimer: 5 },
      { id: 'peer_2', name: 'Kael [Co-op]', x: 490, y: 196, dir: -1, message: 'Nice to meet you!', messageTimer: 5 }
    ];
  }

  update(dt) {
    // Giả lập đồng bộ nội suy vị trí người chơi cùng phòng
    for (const p of this.remotePlayers) {
      p.x += p.dir * 22 * dt;
      if (p.x > 680) p.dir = -1;
      if (p.x < 220) p.dir = 1;
      p.messageTimer = Math.max(0, p.messageTimer - dt);
    }
  }

  setChatMessage(playerId, text, duration = 4) {
    const player = this.remotePlayers.find((peer) => peer.id === playerId);
    if (!player) return false;
    player.message = String(text).replace(/\s+/g, ' ').trim().slice(0, 48);
    player.messageTimer = player.message ? Math.max(0, duration) : 0;
    return true;
  }

  enqueueRender(cmd, cameraOffset) {
    for (const p of this.remotePlayers) {
      const sx = Math.round(p.x - cameraOffset.x);
      const sy = Math.round(p.y - cameraOffset.y);
      cmd.drawQuad({ x: sx - 5, y: sy - 16, w: 10, h: 16, color: [0.38, 0.85, 0.72, 0.85], depthY: p.y, layer: 2 });
      cmd.drawUI((uctx) => {
        uctx.save();
        if (p.message && p.messageTimer > 0) {
          const text = p.message.length > 24 ? `${p.message.slice(0, 23)}…` : p.message;
          uctx.font = '6px "Courier New", monospace';
          uctx.textAlign = 'center';
          const width = Math.min(58, Math.ceil(uctx.measureText(text).width) + 8);
          const x = sx - width / 2;
          const y = sy - 38;
          uctx.fillStyle = '#e8f4f1';
          uctx.fillRect(x, y, width, 12);
          uctx.fillStyle = '#18302f';
          uctx.fillRect(sx - 2, y + 12, 4, 2);
          uctx.fillStyle = '#18302f';
          uctx.fillText(text, sx, y + 8, width - 6);
          uctx.strokeStyle = '#285451';
          uctx.strokeRect(x + 0.5, y + 0.5, width - 1, 11);
        }
        uctx.fillStyle = '#5eead4';
        uctx.font = '6px "Courier New", monospace';
        uctx.textAlign = 'center';
        uctx.fillText(p.name, sx, sy - 20);
        uctx.restore();
      });
    }
  }
}
