import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GameConfig } from '../src/config/GameConfig.js';
import { EventSystem } from '../src/core/EventSystem.js';
import { SaveSystem } from '../src/data/SaveSystem.js';
import { NetworkSyncStub } from '../src/systems/NetworkSyncStub.js';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value)
};

const events = new EventSystem();
const save = new SaveSystem({ events });
save.state.inventory.wood = 9;

let scheduled;
const intervalWindow = {
  document: {
    visibilityState: 'visible',
    addEventListener(name, handler) { this[name] = handler; },
    removeEventListener(name, handler) { if (this[name] === handler) delete this[name]; }
  },
  addEventListener(name, handler) { this[name] = handler; },
  removeEventListener(name, handler) { if (this[name] === handler) delete this[name]; }
};
const oldSetInterval = globalThis.setInterval;
globalThis.setInterval = (handler, delay) => {
  scheduled = { handler, delay };
  return { unref() {} };
};
const timedSave = new SaveSystem({
  window: intervalWindow,
  document: intervalWindow.document,
  autosaveMs: 15_000
});
globalThis.setInterval = oldSetInterval;
assert.equal(scheduled.delay, 15_000);
timedSave.state.inventory.ore = 4;
scheduled.handler();
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).inventory.ore, 4);
timedSave.state.gold = 180;
intervalWindow.beforeunload();
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).gold, 180, 'beforeunload saves progress');
timedSave.state.gold = 190;
intervalWindow.document.visibilityState = 'hidden';
intervalWindow.document.visibilitychange();
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).gold, 190, 'hidden-tab transition saves progress');

events.emit('resource:gathered', { resourceId: 'wood' });
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).inventory.wood, 9);
save.state.level = 2;
events.emit('player:level-up', { level: 2 });
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).level, 2, 'level-up event saves progress');
events.emit('enemy:killed', { tier: 'server_boss' });
save.state.inventory.boss_core += 1;
await Promise.resolve();
assert.equal(JSON.parse(storage.get(GameConfig.STORAGE_KEYS.SAVE)).inventory.boss_core, 1, 'enemy reward saves after synchronous item grant');

const stateReference = save.state;
const validImport = JSON.stringify({
  ...JSON.parse(save.exportSave()),
  inventory: { ...save.state.inventory, wood: 12 }
});
assert.equal(save.importSave(validImport).inventory.wood, 12);
assert.equal(save.state, stateReference, 'import preserves the state object used by gameplay');
assert.equal((await save.importFile({ text: async () => validImport })).inventory.wood, 12);
catchMalformed: {
  try { save.parseSave('{ broken'); } catch (error) {
    assert.match(error.message, /parse save JSON/i);
    break catchMalformed;
  }
  assert.fail('Malformed JSON should throw');
}

const invalid = JSON.stringify({ ...save.state, inventory: { wood: -1 } });
try {
  save.importSave(invalid);
  assert.fail('Invalid schema should throw');
} catch (error) {
  assert.match(error.message, /validation failed/i);
}

assert.equal(save.parseSave(JSON.stringify({
  ...save.state,
  quests: { ...save.state.quests, activeId: null }
})).quests.activeId, null, 'a completed quest chain may have no active quest');

save.save();
const stateBeforeRejectedImport = JSON.stringify(save.state);
const storedBeforeRejectedImport = storage.get(GameConfig.STORAGE_KEYS.SAVE);
for (const [invalidFields, expectedError] of [
  [{ element: 'VOID' }, /element must be one of/],
  [{ characterId: 'unknown-hero' }, /characterId must be one of/],
  [{ quests: { ...save.state.quests, activeId: 'q_unknown' } }, /supported quest ID or null/]
]) {
  const invalidIdentifierSave = {
    ...save.state,
    ...invalidFields,
    quests: invalidFields.quests ?? save.state.quests
  };
  assert.throws(
    () => save.importSave(JSON.stringify(invalidIdentifierSave)),
    expectedError
  );
  assert.equal(JSON.stringify(save.state), stateBeforeRejectedImport, 'rejected identifiers do not mutate live state');
  assert.equal(storage.get(GameConfig.STORAGE_KEYS.SAVE), storedBeforeRejectedImport, 'rejected identifiers do not overwrite local storage');
}

const exported = save.exportSave();
assert.equal(JSON.parse(exported).saveVersion, 1);

let downloadedFilename;
let revokedUrl;
const anchor = {
  click() { downloadedFilename = this.download; },
  remove() {}
};
const downloadDocument = {
  body: { appendChild() {} },
  createElement(tag) {
    assert.equal(tag, 'a');
    return anchor;
  }
};
const downloadWindow = {
  document: downloadDocument,
  URL: {
    createObjectURL(blob) {
      assert.equal(blob.type, 'application/json');
      return 'blob:offline-save';
    },
    revokeObjectURL(url) { revokedUrl = url; }
  },
  addEventListener() {},
  removeEventListener() {}
};
const downloadable = new SaveSystem({
  window: downloadWindow,
  document: downloadDocument,
  autosaveMs: 15_000
});
assert.equal(downloadable.downloadSave('backup.json'), true);
assert.equal(downloadedFilename, 'backup.json');
assert.equal(revokedUrl, 'blob:offline-save');

const network = new NetworkSyncStub();
assert.equal(network.connected, false);
assert.equal(network.roomId, null);
assert.equal(network.localOnly, true);
assert.deepEqual(network.remotePlayers, []);
assert.equal(network.setChatMessage('missing-peer', 'Hello'), false);

const networkSource = await readFile(new URL('../src/systems/NetworkSyncStub.js', import.meta.url), 'utf8');
assert.doesNotMatch(networkSource, /fetch\s*\(|WebSocket|XMLHttpRequest|EventSource|https?:\/\//);

save.dispose();
timedSave.dispose();
downloadable.dispose();
