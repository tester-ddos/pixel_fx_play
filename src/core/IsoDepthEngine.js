import { GameConfig } from '../config/GameConfig.js';

export class IsoDepthEngine {
  static getPerspectiveScale(y) {
    const { LANE_TOP, LANE_BOTTOM, PERSPECTIVE_SCALE_MIN, PERSPECTIVE_SCALE_MAX } = GameConfig.DEPTH;
    const t = Math.max(0, Math.min(1, (y - LANE_TOP) / Math.max(1, LANE_BOTTOM - LANE_TOP)));
    return PERSPECTIVE_SCALE_MIN + (PERSPECTIVE_SCALE_MAX - PERSPECTIVE_SCALE_MIN) * t;
  }

  static worldToScreen(x, y, z = 0, camera = { x: 0, y: 0 }) {
    return {
      sx: Math.round(x - (camera.x || 0)),
      sy: Math.round(y - z - (camera.y || 0)),
      groundY: Math.round(y - (camera.y || 0)),
      scale: this.getPerspectiveScale(y)
    };
  }

  static overlaps25D(a, b, rangeX = 24, rangeY = GameConfig.DEPTH.HIT_DEPTH_TOLERANCE, rangeZ = 24) {
    return (
      Math.abs((a.x || 0) - (b.x || 0)) <= rangeX &&
      Math.abs((a.y || 0) - (b.y || 0)) <= rangeY &&
      Math.abs((a.z || 0) - (b.z || 0)) <= rangeZ
    );
  }
}
