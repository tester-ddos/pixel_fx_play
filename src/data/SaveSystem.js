import { GameConfig } from '../config/GameConfig.js';

export const DEFAULT_SAVE = Object.freeze({
  name: 'Traveler',
  level: 1,
  xp: 0,
  nextXp: 100,
  gold: 100,
  pvpRating: 1000,
  maxHp: 120,
  hp: 120,
  maxStamina: 100,
  stamina: 100,
  atk: 20,
  def: 5,
  weaponTier: 1,
  element: 'FIRE',
  inventory: { wood: 3, ore: 2, crystal: 1, herb: 2, boss_core: 0, potion_hp: 2 },
  fishCaught: { fish_carp: 0, fish_trout: 0, fish_koi: 0, fish_dragon: 0 },
  quests: { activeId: 'q_gather_1', progress: 0, completed: [] }
});

export class SaveSystem {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(GameConfig.STORAGE_KEYS.SAVE);
      if (raw) {
        const saved = JSON.parse(raw);
        const state = {
          ...DEFAULT_SAVE,
          ...saved,
          inventory: { ...DEFAULT_SAVE.inventory, ...(saved.inventory || {}) },
          fishCaught: { ...DEFAULT_SAVE.fishCaught, ...(saved.fishCaught || {}) },
          quests: {
            ...DEFAULT_SAVE.quests,
            ...(saved.quests || {}),
            completed: Array.isArray(saved.quests?.completed) ? saved.quests.completed : []
          }
        };
        return state;
      }
    } catch (error) {
      console.warn('[SaveSystem] Save data could not be loaded; starting with defaults.', error);
    }
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  save() {
    try {
      localStorage.setItem(GameConfig.STORAGE_KEYS.SAVE, JSON.stringify(this.state));
    } catch (error) {
      console.warn('[SaveSystem] Progress could not be saved to localStorage.', error);
    }
  }
}
