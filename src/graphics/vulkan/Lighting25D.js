import { GameConfig } from '../../config/GameConfig.js';

/**
 * Hệ thống ánh sáng động 2.5D cho Vulkan Fragment Shader.
 * Hỗ trợ ánh sáng môi trường theo chu kỳ Ngày/Đêm + tối đa 16 đèn điểm (Point Lights).
 */
export class Lighting25D {
  constructor() {
    this.ambientRgb = [1.0, 1.0, 1.0];
    this.lights = [];
  }

  setAmbientFromSky(ambientDarkness = 0) {
    // Khi trời tối (ambientDarkness -> 0.72), ánh sáng môi trường giảm xuống để đèn nguyên tố nổi bật
    const base = Math.max(0.32, 1.0 - ambientDarkness * 0.85);
    const blueTint = Math.min(1.05, base + ambientDarkness * 0.14);
    this.ambientRgb = [base * 0.96, base * 0.98, blueTint];
  }

  clearLights() {
    this.lights.length = 0;
  }

  addPointLight({ x, y, radius = 64, intensity = 1.0, rgb = [1.0, 0.6, 0.2] }) {
    if (this.lights.length >= GameConfig.VULKAN_PIPELINE.MAX_DYNAMIC_LIGHTS) return;
    this.lights.push({ x, y, radius, intensity, rgb });
  }
}
