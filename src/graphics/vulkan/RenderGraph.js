import { GameConfig } from '../../config/GameConfig.js';

/**
 * RenderGraph điều phối toàn bộ khung hình qua các Render Pass chuẩn Vulkan:
 * Pass 1: Offscreen Geometry & 2.5D Dynamic Lighting Pass (Instanced Batching)
 * Pass 2: Post-Processing Pass (HDR Bloom + Tone Mapping)
 * Pass 3: Crisp Pixel UI Overlay Pass
 */
export class RenderGraph {
  constructor(vulkanContext, commandBuffer, lighting25D) {
    this.vk = vulkanContext;
    this.cmd = commandBuffer;
    this.lighting = lighting25D;

    if (this.vk.isWebGL2) {
      this._initBuffers();
    }
  }

  _initBuffers() {
    const gl = this.vk.gl;
    const maxQuads = GameConfig.VULKAN_PIPELINE.MAX_BATCH_QUADS;

    // Quad chuẩn [0..1, 0..1]
    const quadVerts = new Float32Array([
      0, 0,  1, 0,  0, 1,
      0, 1,  1, 0,  1, 1
    ]);

    this.spriteVao = gl.createVertexArray();
    gl.bindVertexArray(this.spriteVao);

    const cornerVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instance data carries both solid quads and atlas sprites in one batch.
    this.floatsPerInstance = 15;
    this.instanceData = new Float32Array(maxQuads * this.floatsPerInstance);
    this.instanceVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);

    const stride = this.floatsPerInstance * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 32);
    gl.vertexAttribDivisor(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 48);
    gl.vertexAttribDivisor(4, 1);

    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 52);
    gl.vertexAttribDivisor(5, 1);

    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 1, gl.FLOAT, false, stride, 56);
    gl.vertexAttribDivisor(6, 1);

    gl.bindVertexArray(null);

    // Fullscreen Triangle/Quad cho Post-Process Pass
    this.postVao = gl.createVertexArray();
    gl.bindVertexArray(this.postVao);
    const fsVerts = new Float32Array([
      -1, -1,  1, -1, -1,  1,
      -1,  1,  1, -1,  1,  1
    ]);
    const fsVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fsVbo);
    gl.bufferData(gl.ARRAY_BUFFER, fsVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this._initBloomTargets();
  }

  _initBloomTargets() {
    const gl = this.vk.gl;
    this.bloomWidth = Math.max(1, Math.floor(this.vk.logicalWidth / 2));
    this.bloomHeight = Math.max(1, Math.floor(this.vk.logicalHeight / 2));
    this.bloomTargets = [];
    const useHdr = this.vk.hdrSupported;
    if (!this._allocateBloomTargets(useHdr)) {
      this._destroyBloomTargets();
      this.bloomUsesHDR = false;
      if (!useHdr || !this._allocateBloomTargets(false)) {
        this._destroyBloomTargets();
        console.warn('[Renderer] Bloom targets unavailable; continuing without bloom.');
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return;
      }
      console.warn('[Renderer] HDR bloom targets unavailable; using normalized targets.');
    }
    this.bloomUsesHDR = useHdr && this.bloomTargets.length === 2;
    this.bloomInternalFormat = this.bloomUsesHDR ? gl.RGBA16F : gl.RGBA;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _allocateBloomTargets(hdr) {
    const gl = this.vk.gl;
    const internalFormat = hdr ? gl.RGBA16F : gl.RGBA;
    const type = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const filter = hdr && !this.vk.floatLinearSupported ? gl.NEAREST : gl.LINEAR;
    for (let i = 0; i < 2; i++) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, this.bloomWidth, this.bloomHeight, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        this.bloomTargets.push({ framebuffer, texture });
        return false;
      }
      this.bloomTargets.push({ framebuffer, texture });
    }
    return true;
  }

  _destroyBloomTargets() {
    const gl = this.vk.gl;
    for (const target of this.bloomTargets) {
      gl.deleteFramebuffer(target.framebuffer);
      gl.deleteTexture(target.texture);
    }
    this.bloomTargets = [];
  }

  _drawFullscreen(program) {
    const gl = this.vk.gl;
    gl.useProgram(program);
    gl.bindVertexArray(this.postVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.cmd.drawCallCount += 1;
  }

  _renderBloom(sourceTexture) {
    const gl = this.vk.gl;
    if (this.bloomTargets.length !== 2) return null;
    const [targetA, targetB] = this.bloomTargets;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, this.bloomWidth, this.bloomHeight);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targetA.framebuffer);
    gl.useProgram(this.vk.programs.bright);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTexture);
    gl.uniform1i(gl.getUniformLocation(this.vk.programs.bright, 'u_sourceTex'), 0);
    gl.uniform1f(gl.getUniformLocation(this.vk.programs.bright, 'u_threshold'), 0.72);
    this._drawFullscreen(this.vk.programs.bright);

    gl.useProgram(this.vk.programs.blur);
    gl.uniform1i(gl.getUniformLocation(this.vk.programs.blur, 'u_sourceTex'), 0);
    gl.uniform2f(gl.getUniformLocation(this.vk.programs.blur, 'u_texelStep'), 1 / this.bloomWidth, 0);
    gl.bindTexture(gl.TEXTURE_2D, targetA.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetB.framebuffer);
    this._drawFullscreen(this.vk.programs.blur);

    gl.uniform2f(gl.getUniformLocation(this.vk.programs.blur, 'u_texelStep'), 0, 1 / this.bloomHeight);
    gl.bindTexture(gl.TEXTURE_2D, targetB.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetA.framebuffer);
    this._drawFullscreen(this.vk.programs.blur);
    return targetA.texture;
  }

  execute(presetKey = 'HIGH', fxSurfaces = null) {
    this.cmd.sortCommands();

    if (!this.vk.isWebGL2) {
      this._executeFallback2D(fxSurfaces);
      return;
    }

    const gl = this.vk.gl;
    const preset = GameConfig.GRAPHICS_PRESETS[presetKey] || GameConfig.GRAPHICS_PRESETS.HIGH;
    const W = this.vk.logicalWidth;
    const H = this.vk.logicalHeight;

    // --- PASS 1: RENDER WORLD INTO OFFSCREEN FBO ---
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.vk.fbo);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.035, 0.05, 0.086, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const prog = this.vk.programs.sprite;
    gl.useProgram(prog);
    gl.uniform2f(gl.getUniformLocation(prog, 'u_resolution'), W, H);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_atlas'), 0);
    gl.uniform3fv(gl.getUniformLocation(prog, 'u_ambientLight'), this.lighting.ambientRgb);
    this._bindSpriteAtlas();

    // Upload Dynamic Point Lights
    const activeLights = this.lighting.lights.slice(0, preset.dynamicLights);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_lightCount'), activeLights.length);
    if (activeLights.length > 0) {
      const posRad = new Float32Array(16 * 4);
      const colors = new Float32Array(16 * 3);
      activeLights.forEach((l, i) => {
        posRad[i * 4 + 0] = l.x;
        posRad[i * 4 + 1] = l.y;
        posRad[i * 4 + 2] = l.radius;
        posRad[i * 4 + 3] = l.intensity;
        colors[i * 3 + 0] = l.rgb[0];
        colors[i * 3 + 1] = l.rgb[1];
        colors[i * 3 + 2] = l.rgb[2];
      });
      gl.uniform4fv(gl.getUniformLocation(prog, 'u_lightPosRadius'), posRad);
      gl.uniform3fv(gl.getUniformLocation(prog, 'u_lightColor'), colors);
    }

    // Đóng gói Instance Buffer
    const count = this.cmd.quadCommands.length;
    for (let i = 0; i < count; i++) {
      const q = this.cmd.quadCommands[i];
      const base = i * this.floatsPerInstance;
      this.instanceData[base + 0] = q.x;
      this.instanceData[base + 1] = q.y;
      this.instanceData[base + 2] = q.w;
      this.instanceData[base + 3] = q.h;

      this.instanceData[base + 4] = q.uv[0];
      this.instanceData[base + 5] = q.uv[1];
      this.instanceData[base + 6] = q.uv[2];
      this.instanceData[base + 7] = q.uv[3];

      this.instanceData[base + 8] = q.color[0];
      this.instanceData[base + 9] = q.color[1];
      this.instanceData[base + 10] = q.color[2];
      this.instanceData[base + 11] = q.color[3];
      this.instanceData[base + 12] = 0.0;
      this.instanceData[base + 13] = q.textured ? 1 : 0;
      this.instanceData[base + 14] = q.flipX ? 1 : 0;
    }

    if (count > 0) {
      gl.bindVertexArray(this.spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, count * this.floatsPerInstance));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
      this.cmd.drawCallCount += 1;
    }

    if (fxSurfaces?.back) this._drawCanvasOverlay(fxSurfaces.back, 'back');

    // --- PASS 2: BRIGHT-PASS, SEPARABLE BLOOM, THEN TONE-MAPPED COMPOSITE ---
    const bloomTexture = preset.bloom ? this._renderBloom(this.vk.fboTexture) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const postProg = this.vk.programs.post;
    gl.useProgram(postProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.vk.fboTexture);
    gl.uniform1i(gl.getUniformLocation(postProg, 'u_sceneTex'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTexture || this.vk.fboTexture);
    gl.uniform1i(gl.getUniformLocation(postProg, 'u_bloomTex'), 1);
    gl.uniform1f(gl.getUniformLocation(postProg, 'u_exposure'), 1.05);
    gl.uniform1f(gl.getUniformLocation(postProg, 'u_bloomStrength'), bloomTexture ? 0.35 : 0.0);

    this._drawFullscreen(postProg);

    if (fxSurfaces?.front) this._drawCanvasOverlay(fxSurfaces.front, 'front');

    // --- PASS 3: CRISP PIXEL UI OVERLAY ---
    const uctx = this.vk.uiCtx;
    uctx.clearRect(0, 0, W, H);
    for (const drawFn of this.cmd.uiDrawCalls) {
      drawFn(uctx, this.cmd.spriteAtlas);
    }

    gl.useProgram(prog);
    gl.uniform2f(gl.getUniformLocation(prog, 'u_resolution'), W, H);
    gl.uniform3fv(gl.getUniformLocation(prog, 'u_ambientLight'), [1, 1, 1]);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_lightCount'), 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.vk.uiTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.vk.uiCanvas);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_atlas'), 0);

    this.instanceData.set([0, 0, W, H, 0, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0]);
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, this.floatsPerInstance));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    this.cmd.drawCallCount += 1;
  }

  _drawCanvasOverlay(canvas, layer) {
    const gl = this.vk.gl;
    const textureKey = layer === 'back' ? 'fxBackTexture' : 'fxFrontTexture';
    if (!this[textureKey]) {
      this[textureKey] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this[textureKey]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this[textureKey]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);

    const program = this.vk.programs.sprite;
    gl.useProgram(program);
    gl.uniform2f(gl.getUniformLocation(program, 'u_resolution'), this.vk.logicalWidth, this.vk.logicalHeight);
    gl.uniform1i(gl.getUniformLocation(program, 'u_atlas'), 0);
    gl.uniform3fv(gl.getUniformLocation(program, 'u_ambientLight'), [1, 1, 1]);
    gl.uniform1i(gl.getUniformLocation(program, 'u_lightCount'), 0);
    this.instanceData.set([0, 0, this.vk.logicalWidth, this.vk.logicalHeight, 0, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0]);
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, this.floatsPerInstance));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    this.cmd.drawCallCount += 1;
  }

  _executeFallback2D(fxSurfaces = null) {
    const ctx = this.vk.ctx2d;
    const W = this.vk.logicalWidth;
    const H = this.vk.logicalHeight;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, W, H);

    for (const q of this.cmd.quadCommands) {
      if (q.textured && q.spriteFrame && this.cmd.spriteAtlas?.drawFrame(
        ctx, q.spriteFrame, q.x, q.y, q.w, q.h, q.flipX
      )) continue;
      const [r, g, b, a] = q.color;
      ctx.fillStyle = `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;
      ctx.fillRect(q.x, q.y, q.w, q.h);
    }
    if (fxSurfaces?.back) ctx.drawImage(fxSurfaces.back, 0, 0);
    if (fxSurfaces?.front) ctx.drawImage(fxSurfaces.front, 0, 0);
    for (const drawFn of this.cmd.uiDrawCalls) {
      drawFn(ctx, this.cmd.spriteAtlas);
    }
  }

  _bindSpriteAtlas() {
    const gl = this.vk.gl;
    const canvas = this.cmd.spriteAtlas?.atlasCanvas;
    if (canvas && canvas !== this.atlasCanvas) {
      if (!this.atlasTexture) this.atlasTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      this.atlasCanvas = canvas;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture || this.vk.uiTexture);
  }
}
