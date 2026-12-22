import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false } });
const { parseObservatoryCatalog, loadObservatoryCatalog, readSavedCatalog } =
  await server.ssrLoadModule('/src/utils/observatoryCatalog.ts');
const bundled = JSON.parse(await readFile(new URL('../src/data/observatories.json', import.meta.url), 'utf8'));
const site = { ...bundled[0], verifiedAt: '2025-01-01' };
const signal = () => new AbortController().signal;
const json = value => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const storage = new Map();
const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

before(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
});
after(async () => {
  if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
  else delete globalThis.localStorage;
  await server.close();
});

test('accepts the bundled schema and a differently sized automatically verified directory', () => {
  assert.deepEqual(parseObservatoryCatalog(JSON.stringify(bundled)), bundled);
  const updated = [{ ...site, autoVerified: true, visitNotes: ['event', 'phone'] }];
  assert.deepEqual(parseObservatoryCatalog(JSON.stringify(updated)), updated);
});

test('rejects invalid or incomplete catalogs as a whole', () => {
  for (const value of [[], { data: [site] }, [site, site], Array(501).fill(site)]) {
    assert.throws(() => parseObservatoryCatalog(JSON.stringify(value)));
  }
  for (const fields of [
    { id: 'bad id' }, { name: ' ' }, { latitude: 124 }, { longitude: '128' }, { verifiedAt: '2025-02-30' },
    { verifiedAt: '9999-01-01' }, { visitUrl: 'javascript:void(0)' }, { coordinateSourceUrl: '/relative' },
    { visitUrl: 'https://user:pass@example.org/' }, { visitNotes: ['unknown'] }, { visitNotes: ['event', 'event'] },
    { autoVerified: 'true' },
  ]) {
    assert.throws(() => parseObservatoryCatalog(JSON.stringify([site, { ...site, id: 'second', ...fields }])));
  }
});

test('only a complete valid same-origin response replaces the saved directory', async t => {
  const updated = [{ ...site, id: 'updated', autoVerified: true }];
  let respond = () => json(updated);
  t.mock.method(globalThis, 'fetch', (url, init) => {
    assert.equal(url, '/api/public/observatories');
    assert.equal(init.mode, 'same-origin');
    assert.equal(init.redirect, 'error');
    return respond();
  });
  assert.deepEqual(await loadObservatoryCatalog(signal()), updated);
  assert.deepEqual(readSavedCatalog(), updated);
  for (const response of [
    () => json([]), () => json([site, site]), () => new Response('[]', { status: 503 }),
    () => new Response(JSON.stringify([site]), { status: 206, headers: { 'Content-Type': 'application/json' } }),
    () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
    () => new Response(JSON.stringify([site]), { headers: { 'Content-Type': 'application/json', 'Content-Length': 1048577 } }),
    () => new Response(' '.repeat(1048576) + JSON.stringify([site]), { headers: { 'Content-Type': 'application/json' } }),
  ]) {
    respond = response;
    await assert.rejects(loadObservatoryCatalog(signal()));
    assert.deepEqual(readSavedCatalog(), updated);
  }
  storage.set([...storage.keys()][0], 'broken');
  assert.equal(readSavedCatalog(), undefined);
});

test('aborts an unresponsive request after the timeout', async t => {
  t.mock.method(globalThis, 'fetch', (_url, { signal }) =>
    new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })));
  await assert.rejects(loadObservatoryCatalog(signal()), { name: 'AbortError' });
});
