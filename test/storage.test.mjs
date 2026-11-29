import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from './helpers.mjs';

function withStorage(impl, fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: impl, configurable: true });
  try {
    return fn();
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
}
const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const broken = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('quota');
  },
};

test('JSON values round-trip', () =>
  withStorage(memory(), () => {
    S.writeJson('k', { a: [1, 2] });
    assert.deepEqual(S.readJson('k', null), { a: [1, 2] });
  }));

test('a missing or corrupt JSON value gives the fallback', () =>
  withStorage(memory(), () => {
    assert.deepEqual(S.readJson('missing', ['x']), ['x']);
    localStorage.setItem('bad', '{not json');
    assert.equal(S.readJson('bad', 7), 7);
  }));

test('text values round-trip and default to an empty string', () =>
  withStorage(memory(), () => {
    assert.equal(S.readText('city'), '');
    S.writeText('city', 'Delhi');
    assert.equal(S.readText('city'), 'Delhi');
  }));

test('blocked storage never throws', () =>
  withStorage(broken, () => {
    assert.equal(S.readJson('k', 'fb'), 'fb');
    assert.equal(S.readText('k'), '');
    assert.doesNotThrow(() => S.writeJson('k', 1));
    assert.doesNotThrow(() => S.writeText('k', 'v'));
  }));

test('no storage object at all is handled', () => {
  assert.equal(S.readJson('k', 'fb'), 'fb');
  assert.equal(S.readText('k'), '');
});

test('storage keys are stable', () => {
  assert.deepEqual({ ...S.KEYS }, { day: 'hs-day', diary: 'hs-diary', city: 'hs-city' });
});
