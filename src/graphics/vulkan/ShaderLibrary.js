export const ShaderLibrary = Object.freeze({
  // Vertex Shader cho Instanced Sprite & Quad Batching chuẩn Pixel-Perfect
  SPRITE_VERT: `#version 300 es
    precision highp float;

    layout(location = 0) in vec2 a_corner;      // [0..1, 0..1]
    layout(location = 1) in vec4 a_destRect;    // x, y, w, h (Logical Pixels)
    layout(location = 2) in vec4 a_uvRect;      // u, v, uw, vh
    layout(location = 3) in vec4 a_color;       // r, g, b, a tint
    layout(location = 4) in float a_depthZ;     // Normalized depth [0..1]
    layout(location = 5) in float a_textured;
    layout(location = 6) in float a_flipX;

    uniform vec2 u_resolution;

    out vec2 v_uv;
    out vec4 v_color;
    out vec2 v_worldPos;
    out float v_textured;

    void main() {
      vec2 pixelPos = a_destRect.xy + a_corner * a_destRect.zw;
      v_worldPos = pixelPos;

      // Chuyển tọa độ pixel sang Clip Space [-1..1]
      vec2 clipPos = (pixelPos / u_resolution) * 2.0 - 1.0;
      clipPos.y = -clipPos.y;

      gl_Position = vec4(clipPos, a_depthZ, 1.0);
      float cornerX = mix(a_corner.x, 1.0 - a_corner.x, a_flipX);
      v_uv = a_uvRect.xy + vec2(cornerX, a_corner.y) * a_uvRect.zw;
      v_color = a_color;
      v_textured = a_textured;
    }
  `,

  // Fragment Shader hỗ trợ Dynamic 2.5D Point Lights & Ambient Day/Night
  SPRITE_FRAG: `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in vec4 v_color;
    in vec2 v_worldPos;
    in float v_textured;

    uniform sampler2D u_atlas;
    uniform vec3 u_ambientLight;
    uniform int u_lightCount;
    uniform vec4 u_lightPosRadius[16]; // xy = pos, z = radius, w = intensity
    uniform vec3 u_lightColor[16];

    out vec4 outColor;

    void main() {
      vec4 baseColor = (v_textured > 0.5) ? texture(u_atlas, v_uv) * v_color : v_color;
      if (baseColor.a < 0.01) discard;

      // Tính tổng ánh sáng động 2.5D (Vulkan Dynamic Lighting Pass)
      vec3 totalLight = u_ambientLight;
      for (int i = 0; i < 16; i++) {
        if (i >= u_lightCount) break;
        vec2 lPos = u_lightPosRadius[i].xy;
        float radius = max(1.0, u_lightPosRadius[i].z);
        float intensity = u_lightPosRadius[i].w;

        float dist = distance(v_worldPos, lPos);
        if (dist < radius) {
          float atten = 1.0 - (dist / radius);
          atten = atten * atten * intensity;
          totalLight += u_lightColor[i] * atten;
        }
      }

      outColor = vec4(baseColor.rgb * totalLight, baseColor.a);
    }
  `,

  // Fullscreen shaders for bright extraction, separable blur and final tone mapping.
  POST_VERT: `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 a_pos;
    out vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `,

  BRIGHT_FRAG: `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_sourceTex;
    uniform float u_threshold;
    out vec4 outColor;
    void main() {
      vec3 color = texture(u_sourceTex, v_uv).rgb;
      float brightness = max(max(color.r, color.g), color.b);
      float knee = max(0.001, u_threshold * 0.5);
      float soft = clamp((brightness - u_threshold + knee) / (2.0 * knee), 0.0, 1.0);
      soft = soft * soft * knee;
      float contribution = max(brightness - u_threshold, soft) / max(brightness, 0.0001);
      outColor = vec4(color * contribution, 1.0);
    }
  `,

  BLUR_FRAG: `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_sourceTex;
    uniform vec2 u_texelStep;
    out vec4 outColor;
    void main() {
      vec3 color = texture(u_sourceTex, v_uv).rgb * 0.227027;
      color += texture(u_sourceTex, v_uv + u_texelStep * 1.384615).rgb * 0.316216;
      color += texture(u_sourceTex, v_uv - u_texelStep * 1.384615).rgb * 0.316216;
      color += texture(u_sourceTex, v_uv + u_texelStep * 3.230769).rgb * 0.070270;
      color += texture(u_sourceTex, v_uv - u_texelStep * 3.230769).rgb * 0.070270;
      outColor = vec4(color, 1.0);
    }
  `,

  POST_FRAG: `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_sceneTex;
    uniform sampler2D u_bloomTex;
    uniform float u_exposure;
    uniform float u_bloomStrength;
    out vec4 outColor;

    vec3 acesToneMap(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec4 col = texture(u_sceneTex, v_uv);
      vec3 bloom = texture(u_bloomTex, v_uv).rgb;
      vec3 hdr = max(vec3(0.0), col.rgb + bloom * u_bloomStrength);
      outColor = vec4(acesToneMap(hdr * u_exposure), col.a);
    }
  `
});
