import { GameConfig } from '../../config/GameConfig.js';

/**
 * Vulkan CommandBuffer: Ghi nhận danh sách lệnh vẽ (Quad / Sprite / Text) trong 1 frame,
 * tự động phân loại theo Pass và đẩy lên GPU bằng Instanced Draw Call duy nhất.
 */
export class CommandBuffer {
  constructor(maxQuads = GameConfig.VULKAN_PIPELINE.MAX_BATCH_QUADS) {
    this.maxQuads = maxQuads;
    this.quadCommands = [];
    this.uiDrawCalls = [];
    this.drawCallCount = 0;
    this.spriteAtlas = null;
  }

  setSpriteAtlas(spriteAtlas) {
    this.spriteAtlas = spriteAtlas;
  }

  beginFrame() {
    this.quadCommands.length = 0;
    this.uiDrawCalls.length = 0;
    this.drawCallCount = 0;
  }

  /**
   * Đẩy lệnh vẽ hình chữ nhật màu (hoặc Sprite Quad) vào hàng đợi GPU
   * @param {number} layer - 0: Sky, 1: WorldGround, 2: DepthEntities, 3: OverlayFX
   */
  drawQuad({
    x, y, w, h, color = [1, 1, 1, 1], depthY = 0, layer = 2,
    uv = [0, 0, 1, 1], textured = false, flipX = false, spriteFrame = null
  }) {
    if (this.quadCommands.length >= this.maxQuads) return;
    this.quadCommands.push({
      x: Math.round(x),
      y: Math.round(y),
      w: Math.round(w),
      h: Math.round(h),
      color,
      depthY,
      layer,
      uv,
      textured,
      flipX,
      spriteFrame
    });
  }

  drawSprite({
    id, x, y, w = null, h = null, scale = 1, animation = null,
    time = 0, frame = null, color = [1, 1, 1, 1], depthY = 0,
    layer = 2, flipX = false
  }) {
    const sprite = this.spriteAtlas?.get(id);
    const spriteFrame = this.spriteAtlas?.resolve(id, animation, time, frame);
    if (!sprite || !spriteFrame) return false;
    const width = Math.max(1, Math.round(w ?? spriteFrame.width * scale));
    const height = Math.max(1, Math.round(h ?? spriteFrame.height * scale));
    const left = Math.round(x - spriteFrame.anchor.x * width);
    const top = Math.round(y - spriteFrame.anchor.y * height);
    this.drawQuad({
      x: left, y: top, w: width, h: height, color, depthY, layer,
      uv: spriteFrame.uv, textured: true, flipX, spriteFrame
    });
    return true;
  }

  /**
   * Đẩy lệnh vẽ UI / Text lên lớp HUD Overlay sắc nét
   */
  drawUI(fn) {
    this.uiDrawCalls.push(fn);
  }

  drawUISprite(ctx, id, x, y, w, h, { animation = null, time = 0, frame = null, flipX = false } = {}) {
    const spriteFrame = this.spriteAtlas?.resolve(id, animation, time, frame);
    if (!spriteFrame) return false;
    return this.spriteAtlas.drawFrame(ctx, spriteFrame, x, y, w, h, flipX);
  }

  /**
   * Sắp xếp lệnh vẽ theo Layer -> DepthY (chiều sâu 2.5D) trước khi Submit lên GPU
   */
  sortCommands() {
    this.quadCommands.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      return a.depthY - b.depthY;
    });
  }
}
