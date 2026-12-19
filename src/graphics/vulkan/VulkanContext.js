import { GameConfig } from '../../config/GameConfig.js';
import { ShaderLibrary } from './ShaderLibrary.js';

/**
 * Mô phỏng kiến trúc Vulkan Explicit Graphics API trên WebGL2 Hardware Acceleration.
 * Quản lý Device, Framebuffer Offscreen (Swapchain Target), Pipeline State Objects (PSO).
 */
export class VulkanContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.logicalWidth = GameConfig.LOGICAL_WIDTH;
    this.logicalHeight = GameConfig.LOGICAL_HEIGHT;
    this.backendName = 'Vulkan-WebGL2-Pipeline';

    // Khởi tạo WebGL2 Context với cấu hình tối ưu cho Pixel Art
    this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance'
    });

    this.isWebGL2 = Boolean(this.gl);
    this.ctx2d = null;
    if (!this.isWebGL2) {
      this.backendName = 'Canvas2D-Fallback';
      this._createCanvasFallback(canvas);
    }

    // Lớp phủ HUD sắc nét bằng Canvas 2D tách riêng (Overlay Swapchain Layer)
    this.uiCanvas = document.createElement('canvas');
    this.uiCanvas.width = this.logicalWidth;
    this.uiCanvas.height = this.logicalHeight;
    this.uiCtx = this.uiCanvas.getContext('2d');
    this.uiCtx.imageSmoothingEnabled = false;

    this.programs = {};
    this.fbo = null;
    this.fboTexture = null;
    this.uiTexture = null;
    this.hdrSupported = Boolean(this.gl?.getExtension('EXT_color_buffer_float'));
    this.floatLinearSupported = Boolean(this.gl?.getExtension('OES_texture_float_linear'));

    if (this.isWebGL2) {
      try {
        this._initPipelineObjects();
        this._initOffscreenSwapchain();
      } catch (error) {
        console.warn('[Renderer] WebGL2 pipeline unavailable; using Canvas2D fallback.', error);
        this.isWebGL2 = false;
        this.backendName = 'Canvas2D-Fallback';
        this._createCanvasFallback(canvas);
      }
    }

    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.isWebGL2 = false;
      this.backendName = 'Canvas2D-Fallback';
      this._createCanvasFallback(canvas);
    });

    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _compileShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const err = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`[VulkanShaderCompileError] ${err}`);
    }
    return shader;
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`[VulkanPipelineLinkError] ${gl.getProgramInfoLog(prog)}`);
    }
    return prog;
  }

  _initPipelineObjects() {
    const gl = this.gl;
    this.programs.sprite = this._createProgram(ShaderLibrary.SPRITE_VERT, ShaderLibrary.SPRITE_FRAG);
    this.programs.post = this._createProgram(ShaderLibrary.POST_VERT, ShaderLibrary.POST_FRAG);
    this.programs.bright = this._createProgram(ShaderLibrary.POST_VERT, ShaderLibrary.BRIGHT_FRAG);
    this.programs.blur = this._createProgram(ShaderLibrary.POST_VERT, ShaderLibrary.BLUR_FRAG);

    // Khóa Alpha Blending chuẩn
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Texture chứa lớp UI Overlay từ Canvas2D
    this.uiTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.uiTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  _initOffscreenSwapchain() {
    const gl = this.gl;
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);

    this.fboTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fboTexture);
    const allocate = (hdr) => {
      gl.texImage2D(
        gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA,
        this.logicalWidth, this.logicalHeight, 0,
        gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    allocate(this.hdrSupported);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTexture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      if (!this.hdrSupported) throw new Error('Offscreen framebuffer is incomplete.');
      this.hdrSupported = false;
      allocate(false);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTexture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Offscreen framebuffer is incomplete in both HDR and normalized formats.');
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _createCanvasFallback(sourceCanvas) {
    if (!this.fallbackCanvas) {
      this.fallbackCanvas = document.createElement('canvas');
      this.fallbackCanvas.className = 'game-canvas-fallback';
      sourceCanvas.insertAdjacentElement('afterend', this.fallbackCanvas);
    }
    this.fallbackCanvas.width = this.logicalWidth;
    this.fallbackCanvas.height = this.logicalHeight;
    this.fallbackCanvas.style.width = sourceCanvas.style.width || `${this.logicalWidth}px`;
    this.fallbackCanvas.style.height = sourceCanvas.style.height || `${this.logicalHeight}px`;
    sourceCanvas.style.visibility = 'hidden';
    this.ctx2d = this.fallbackCanvas.getContext('2d', { alpha: false });
    this.ctx2d.imageSmoothingEnabled = false;
  }

  resize() {
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const aspect = this.logicalWidth / this.logicalHeight;

    let displayW = winW;
    let displayH = Math.floor(winW / aspect);
    if (displayH > winH) {
      displayH = winH;
      displayW = Math.floor(winH * aspect);
    }

    const renderCanvas = this.isWebGL2 ? this.canvas : (this.fallbackCanvas || this.canvas);
    this.canvas.width = this.logicalWidth;
    this.canvas.height = this.logicalHeight;
    this.canvas.style.width = `${displayW}px`;
    this.canvas.style.height = `${displayH}px`;
    if (this.fallbackCanvas) {
      this.fallbackCanvas.width = this.logicalWidth;
      this.fallbackCanvas.height = this.logicalHeight;
      this.fallbackCanvas.style.width = `${displayW}px`;
      this.fallbackCanvas.style.height = `${displayH}px`;
      this.canvas.style.visibility = this.isWebGL2 ? 'visible' : 'hidden';
    }
    renderCanvas.style.imageRendering = 'pixelated';
    this.scale = displayW / this.logicalWidth;

    if (this.isWebGL2) {
      this.gl.viewport(0, 0, this.logicalWidth, this.logicalHeight);
    } else if (this.ctx2d) {
      this.ctx2d.imageSmoothingEnabled = false;
    }
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
  }
}
