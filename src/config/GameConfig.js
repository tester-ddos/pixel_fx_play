export const GameConfig = Object.freeze({
  TITLE: 'ELEMENTAL CHRONICLES 2.5D [VULKAN PIPELINE]',
  VERSION: '2.0.0-vulkan-skeleton',
  LOGICAL_WIDTH: 480,
  LOGICAL_HEIGHT: 270,
  TARGET_FPS: 60,
  MAX_DELTA_TIME: 0.05,
  STORAGE_KEYS: {
    SETTINGS: 'ec_vk_settings_v2',
    SAVE: 'ec_vk_save_v2'
  },
  DEPTH: {
    LANE_TOP: 132,
    LANE_BOTTOM: 248,
    PERSPECTIVE_SCALE_MIN: 0.90,
    PERSPECTIVE_SCALE_MAX: 1.08,
    GRAVITY: 680,
    HIT_DEPTH_TOLERANCE: 14
  },
  VULKAN_PIPELINE: {
    MAX_BATCH_QUADS: 4096,
    MAX_DYNAMIC_LIGHTS: 16,
    ENABLE_HDR_BLOOM: true,
    PIXEL_SNAP: true
  },
  GRAPHICS_PRESETS: {
    LOW:    { label: 'LOW',    clouds: 3,  stars: 15, parallaxLayers: 2, dynamicLights: 2,  bloom: false, maxEffects: 3, effectBudget: 8 },
    MEDIUM: { label: 'MEDIUM', clouds: 5,  stars: 30, parallaxLayers: 3, dynamicLights: 6,  bloom: true,  maxEffects: 8, effectBudget: 20 },
    HIGH:   { label: 'HIGH',   clouds: 7,  stars: 50, parallaxLayers: 4, dynamicLights: 12, bloom: true,  maxEffects: 16, effectBudget: 36 },
    ULTRA:  { label: 'ULTRA',  clouds: 10, stars: 75, parallaxLayers: 4, dynamicLights: 16, bloom: true,  maxEffects: 24, effectBudget: 48 }
  },
  ELEMENTS: {
    FIRE:      { id: 'fire',      name: 'Hỏa',  color: '#f97316', lightRgb: [1.0, 0.45, 0.1] },
    WATER:     { id: 'water',     name: 'Thủy', color: '#38bdf8', lightRgb: [0.22, 0.74, 0.97] },
    WOOD:      { id: 'wood',      name: 'Mộc',  color: '#4ade80', lightRgb: [0.29, 0.87, 0.50] },
    LIGHTNING: { id: 'lightning', name: 'Lôi',  color: '#a855f7', lightRgb: [0.66, 0.33, 0.97] }
  },
  PALETTE: {
    BG_DARK: '#090d16',
    BG_PANEL: '#131b2e',
    BORDER: '#334155',
    ACCENT_GOLD: '#facc15',
    TEXT_PRIMARY: '#f8fafc',
    TEXT_MUTED: '#94a3b8'
  }
});
