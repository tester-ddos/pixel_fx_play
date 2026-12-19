import { GameConfig } from '../config/GameConfig.js';

export class GameLoop {
  constructor(updateFn, renderFn) {
    this.updateFn = updateFn;
    this.renderFn = renderFn;
    this.lastTime = 0;
    this.isRunning = false;
    this.rafId = null;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    this.isRunning = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  loop(currentTime) {
    if (!this.isRunning) return;
    const dt = Math.min((currentTime - this.lastTime) / 1000, GameConfig.MAX_DELTA_TIME);
    this.lastTime = currentTime;

    this.updateFn(dt);
    this.renderFn();

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }
}
