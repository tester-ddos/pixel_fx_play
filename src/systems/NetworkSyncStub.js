/**
 * Offline-only local multiplayer placeholder.
 * This project has no real local co-op AI or network transport.
 */
export class NetworkSyncStub {
  constructor() {
    this.connected = false;
    this.roomId = null;
    this.localOnly = true;
    this.remotePlayers = [];
  }

  update(_dt) {}

  setChatMessage(_playerId, _text, _duration = 4) { return false; }

  enqueueRender(_cmd, _cameraOffset) {}
}
