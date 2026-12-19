import { GameConfig } from '../config/GameConfig.js';
import { CHARACTER_CATALOG } from './CharacterCatalog.js';

export const DEFAULT_SAVE = Object.freeze({
  name: 'Traveler',
  characterId: 'traveler',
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
  quests: { activeId: 'q_gather_1', progress: 0, completed: [] },
  saveVersion: 1
});

const SAVE_EVENT_NAMES = [
  'resource:gathered',
  'enemy:killed',
  'fish:caught',
  'equipment:crafted',
  'quest:completed',
  'inventory:changed',
  'player:level-up'
];

const QUEST_IDS = new Set(['q_gather_1', 'q_forge_1', 'q_fish_1', 'q_arena_1']);
const CHARACTER_IDS = new Set(CHARACTER_CATALOG.map((character) => character.id));
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isNonNegativeNumber = (value) => isFiniteNumber(value) && value >= 0;

export class SaveSystem {
  constructor(options = {}) {
    if (options && typeof options.on === 'function') options = { events: options };
    this.options = options || {};
    this.storage = this.options.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    this.environment = this.options.window || (typeof window !== 'undefined' ? window : null);
    this.document = this.options.document || (typeof document !== 'undefined' ? document : null);
    this.events = this.options.events || null;
    this.lastError = null;
    this.state = this.load();
    this._eventUnsubs = [];
    this._interval = null;
    this._beforeUnload = null;
    this._visibilityChange = null;
    this._bindEvents();
    this.start();
  }

  load() {
    try {
      if (!this.storage) return this.cloneDefault();
      const raw = this.storage.getItem(GameConfig.STORAGE_KEYS.SAVE);
      if (raw) {
        const saved = JSON.parse(raw);
        const validation = SaveSystem.validateSave(saved);
        if (!validation.valid) {
          throw new Error(`Invalid local save: ${validation.errors.join('; ')}`);
        }
        return this.normalizeSave(saved);
      }
    } catch (error) {
      this.lastError = error;
      console.warn('[SaveSystem] Save data could not be loaded; starting with defaults.', error);
    }
    return this.cloneDefault();
  }

  cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  normalizeSave(saved) {
    return {
      ...this.cloneDefault(),
      ...saved,
      characterId: saved.characterId ?? DEFAULT_SAVE.characterId,
      saveVersion: 1,
      inventory: { ...DEFAULT_SAVE.inventory, ...(saved.inventory || {}) },
      fishCaught: { ...DEFAULT_SAVE.fishCaught, ...(saved.fishCaught || {}) },
      quests: {
        ...DEFAULT_SAVE.quests,
        ...(saved.quests || {}),
        completed: Array.isArray(saved.quests?.completed) ? saved.quests.completed : []
      }
    };
  }

  save() {
    try {
      if (!this.storage) throw new Error('Local storage is unavailable.');
      this.storage.setItem(GameConfig.STORAGE_KEYS.SAVE, JSON.stringify({ ...this.state, saveVersion: 1 }));
      this.lastError = null;
      return true;
    } catch (error) {
      this.lastError = error;
      console.warn('[SaveSystem] Progress could not be saved to localStorage.', error);
      return false;
    }
  }

  start() {
    if (this._interval || typeof setInterval !== 'function') return;
    if (!this.environment && this.options.autosave !== true) return;
    const intervalMs = isFiniteNumber(this.options.autosaveMs) ? this.options.autosaveMs : 15_000;
    this._interval = setInterval(() => this.save(), intervalMs);
    if (typeof this._interval?.unref === 'function') this._interval.unref();
  }

  stop() {
    if (this._interval && typeof clearInterval === 'function') clearInterval(this._interval);
    this._interval = null;
  }

  dispose() {
    this.stop();
    for (const unsubscribe of this._eventUnsubs) unsubscribe();
    this._eventUnsubs = [];
    if (this.environment && this._beforeUnload) this.environment.removeEventListener?.('beforeunload', this._beforeUnload);
    if (this.document && this._visibilityChange) this.document.removeEventListener?.('visibilitychange', this._visibilityChange);
  }

  _bindEvents() {
    if (this.events?.on) {
      for (const name of SAVE_EVENT_NAMES) {
        const unsubscribe = this.events.on(name, () => {
          if (name === 'enemy:killed') {
            // Combat awards boss inventory immediately after emitting this event.
            queueMicrotask(() => this.save());
          } else {
            this.save();
          }
        });
        this._eventUnsubs.push(unsubscribe);
      }
    }
    if (this.environment) {
      this._beforeUnload = () => this.save();
      this.environment.addEventListener?.('beforeunload', this._beforeUnload);
    }
    if (this.document) {
      this._visibilityChange = () => {
        if (this.document.visibilityState === 'hidden') this.save();
      };
      this.document.addEventListener?.('visibilitychange', this._visibilityChange);
    }
  }

  static validateSave(value) {
    const errors = [];
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { valid: false, errors: ['Save must be a JSON object.'] };
    }
    if (value.saveVersion !== undefined && value.saveVersion !== 1) {
      errors.push(`Unsupported saveVersion: ${String(value.saveVersion)}.`);
    }
    if (typeof value.name !== 'string' || !value.name.trim()) errors.push('name must be a non-empty string.');
    if (value.characterId !== undefined &&
        (typeof value.characterId !== 'string' || !CHARACTER_IDS.has(value.characterId))) {
      errors.push(`characterId must be one of ${[...CHARACTER_IDS].join(', ')}.`);
    }

    for (const key of ['level', 'xp', 'nextXp', 'gold', 'pvpRating', 'maxHp', 'hp', 'maxStamina', 'stamina', 'atk', 'def', 'weaponTier']) {
      if (!isNonNegativeNumber(value[key])) errors.push(`${key} must be a non-negative number.`);
    }
    if (typeof value.element !== 'string' || !Object.hasOwn(GameConfig.ELEMENTS, value.element)) {
      errors.push(`element must be one of ${Object.keys(GameConfig.ELEMENTS).join(', ')}.`);
    }

    if (!value.inventory || typeof value.inventory !== 'object' || Array.isArray(value.inventory)) {
      errors.push('inventory must be an object.');
    } else {
      for (const [key, count] of Object.entries(value.inventory)) {
        if (!/^[_a-zA-Z][_a-zA-Z0-9]*$/.test(key) || !isNonNegativeNumber(count)) {
          errors.push(`inventory.${key} must be a valid key with a non-negative number.`);
        }
      }
    }
    if (!value.fishCaught || typeof value.fishCaught !== 'object' || Array.isArray(value.fishCaught)) {
      errors.push('fishCaught must be an object.');
    } else {
      for (const [key, count] of Object.entries(value.fishCaught)) {
        if (!isNonNegativeNumber(count)) errors.push(`fishCaught.${key} must be a non-negative number.`);
      }
    }
    if (!value.quests || typeof value.quests !== 'object' || Array.isArray(value.quests)) {
      errors.push('quests must be an object.');
    } else {
      if (value.quests.activeId !== null &&
          (typeof value.quests.activeId !== 'string' || !QUEST_IDS.has(value.quests.activeId))) {
        errors.push('quests.activeId must be a supported quest ID or null.');
      }
      if (!isNonNegativeNumber(value.quests.progress)) errors.push('quests.progress must be a non-negative number.');
      if (!Array.isArray(value.quests.completed) || value.quests.completed.some((id) => typeof id !== 'string')) {
        errors.push('quests.completed must be an array of strings.');
      }
    }
    return { valid: errors.length === 0, errors };
  }

  validateSave(value) {
    return SaveSystem.validateSave(value);
  }

  parseSave(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      const message = `Could not parse save JSON: ${error.message}`;
      this.lastError = new Error(message);
      throw this.lastError;
    }
    const validation = SaveSystem.validateSave(parsed);
    if (!validation.valid) {
      const message = `Save validation failed: ${validation.errors.join(' ')}`;
      this.lastError = new Error(message);
      throw this.lastError;
    }
    return this.normalizeSave(parsed);
  }

  importSave(text) {
    const imported = this.parseSave(text);
    Object.assign(this.state, imported);
    this.save();
    return this.state;
  }

  async importFile(file) {
    if (!file || typeof file.text !== 'function') throw new Error('A local JSON file is required.');
    let text;
    try {
      text = await file.text();
    } catch (error) {
      throw new Error(`Could not read the local save file: ${error.message}`);
    }
    return this.importSave(text);
  }

  exportSave() {
    return JSON.stringify({ ...this.state, saveVersion: 1 }, null, 2);
  }

  downloadSave(filename = 'elemental-chronicles-save.json') {
    if (typeof Blob !== 'undefined' && this.environment?.document?.createElement) {
      const doc = this.environment.document;
      const blob = new Blob([this.exportSave()], { type: 'application/json' });
      const url = (this.environment.URL || URL).createObjectURL(blob);
      const anchor = doc.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      doc.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      (this.environment.URL || URL).revokeObjectURL(url);
      return true;
    }
    throw new Error('Local save download is not supported by this environment.');
  }
}
