export const FISH_CATALOG = [
  { id: 'fish_carp',   name: 'Cá Chép Suối',   rarity: 'COMMON',   gold: 15,  xp: 8,   difficulty: 0.7 },
  { id: 'fish_trout',  name: 'Cá Hồi Ngọc',    rarity: 'UNCOMMON', gold: 35,  xp: 18,  difficulty: 1.0 },
  { id: 'fish_koi',    name: 'Cá Koi Lửa',     rarity: 'RARE',     gold: 80,  xp: 40,  difficulty: 1.35 },
  { id: 'fish_dragon', name: 'Cá Rồng Cổ Đại', rarity: 'MYTHIC',   gold: 220, xp: 110, difficulty: 1.75 }
];

export const NPC_CATALOG = [
  { id: 'npc_elder',  name: 'Trưởng Lão Sol',   role: 'QUEST',   x: 210,  y: 156, color: [0.98, 0.80, 0.08, 1] },
  { id: 'npc_smith',  name: 'Thợ Rèn Vulcan',   role: 'CRAFT',   x: 390,  y: 148, color: [0.97, 0.45, 0.08, 1] },
  { id: 'npc_fisher', name: 'Ngư Dân Kai',      role: 'FISHING', x: 610,  y: 186, color: [0.22, 0.74, 0.97, 1] },
  { id: 'npc_arena',  name: 'Đấu Sĩ Lyra',      role: 'PVP',     x: 840,  y: 162, color: [0.95, 0.25, 0.37, 1] }
];

export const GATE_CATALOG = [
  { id: 'gate_dungeon', name: 'Cổng Hầm Ngục Rừng Sâu', type: 'dungeon',     x: 1180, y: 166, color: [0.29, 0.87, 0.50, 1] },
  { id: 'gate_raid',    name: 'Cổng Boss Server Hư Không', type: 'boss_server', x: 1720, y: 168, color: [0.66, 0.33, 0.97, 1] }
];
