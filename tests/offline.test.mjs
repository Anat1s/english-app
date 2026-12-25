import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshImport } from './helpers.mjs';

// 폰에 이미 앱이 깔려 있는 상황. reg: 새 버전이 들어오는 중인지 등
async function openApp(reg) {
  const sent = [];
  const full = { installing: null, waiting: null, active: { postMessage: (m) => sent.push(m) }, update: async () => {}, ...reg };
  const serviceWorker = { controller: {}, addEventListener() {}, register: async () => full, ready: Promise.resolve(full) };
  Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker }, configurable: true });
  await (await freshImport('../js/offline.js')).startOffline();
  return sent;
}

test('열 때마다 빠진 파일을 채우게 한다', async () => {
  assert.deepEqual(await openApp({}), ['fill']);
});

test('새 버전이 들어오는 중이면 옛 버전에게 파일을 채우게 하지 않는다', async () => {
  assert.deepEqual(await openApp({ installing: {} }), []);
  assert.deepEqual(await openApp({ waiting: {} }), []);
});

test('인터넷이 없어 새 버전을 확인하지 못해도 오류로 멈추지 않는다', async () => {
  assert.deepEqual(await openApp({ update: async () => { throw new TypeError('offline'); } }), []);
});
