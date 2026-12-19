export class Camera {
  constructor({ viewportWidth = 480, viewportHeight = 270, worldWidth = 1920 } = {}) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.worldWidth = worldWidth;
    this.x = 0;
    this.y = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
  }

  shake(intensity = 4, duration = 0.16) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  follow(target, dt = 0.016) {
    const desiredX = target.x - this.viewportWidth * 0.42;
    const maxCamX = Math.max(0, this.worldWidth - this.viewportWidth);
    const clampedX = Math.max(0, Math.min(maxCamX, desiredX));
    this.x += (clampedX - this.x) * Math.min(1, dt * 8.5);

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    }
  }

  getOffset() {
    const sx = this.shakeTimer > 0 ? (Math.random() * 2 - 1) * this.shakeIntensity : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() * 2 - 1) * this.shakeIntensity : 0;
    return { x: Math.round(this.x + sx), y: Math.round(this.y + sy) };
  }
}
