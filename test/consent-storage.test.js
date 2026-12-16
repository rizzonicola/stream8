import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STORAGE_KEYS } from '../src/utils/storageKeys.js';
import { isHistoryStorageAllowed } from '../src/utils/storage.js';

function mockStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test('la cache AniList richiede un consenso esplicito alla cronologia', () => {
  const original = globalThis.localStorage;
  try {
    globalThis.localStorage = mockStorage();
    assert.equal(isHistoryStorageAllowed(), false);

    localStorage.setItem(STORAGE_KEYS.CONSENT, JSON.stringify({ historyEnabled: true }));
    assert.equal(isHistoryStorageAllowed(), true);

    localStorage.setItem(STORAGE_KEYS.CONSENT, JSON.stringify({ historyEnabled: false }));
    assert.equal(isHistoryStorageAllowed(), false);

    localStorage.setItem(STORAGE_KEYS.CONSENT, '{non-json');
    assert.equal(isHistoryStorageAllowed(), false);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
