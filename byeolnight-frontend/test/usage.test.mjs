import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false } });
const { classifySource, recordUsage } = await server.ssrLoadModule('/src/lib/api/usage.ts');
const { watchActivity, watchExposure } = await server.ssrLoadModule('/src/utils/usageActivity.ts');
after(() => server.close());

function replace(t, key, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, key, previous);
    else delete globalThis[key];
  });
}

test('유입 주소의 도메인 경계를 구분하고 검색어와 원본 URL은 버린다', () => {
  for (const [referrer, expected] of [
    ['', 'DIRECT'], ['https://example.org/posts/45', 'DIRECT'],
    ['https://search.naver.com/search.naver?query=private', 'NAVER'],
    ['https://www.google.co.kr/', 'GOOGLE'], ['https://t.co/path', 'SOCIAL'],
    ['https://google.com.example.org/', 'OTHER'], ['https://notnaver.com', 'OTHER'],
  ]) assert.equal(classifySource(referrer, 'https://example.org'), expected);
});

test('화면을 볼 때만 보내고 회원 전환·30분 비활동·한국 자정에 방문을 분리한다', async t => {
  const calls = [];
  let now = Date.parse('2026-12-24T14:59:00Z');
  let saved;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options, data: JSON.parse(options.body) });
    throw new Error('통계 전송 실패');
  });
  replace(t, 'document', { visibilityState: 'hidden', referrer: 'https://search.naver.com/?query=private' });
  replace(t, 'location', { origin: 'https://example.org' });
  replace(t, 'sessionStorage', { getItem: () => '{', setItem: (_, value) => { saved = JSON.parse(value); } });
  await recordUsage(null, { kind: 'VIEW' });
  assert.equal(calls.length, 0);
  document.visibilityState = 'visible';
  await recordUsage(null, { kind: 'VIEW' });
  const first = calls[0];
  assert.ok(first.url.endsWith('/public/usage'));
  assert.equal(first.options.referrerPolicy, 'no-referrer');
  assert.equal(first.options.credentials, 'include');
  assert.equal(first.options.redirect, 'error');
  assert.match(first.data.visitId, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  assert.deepEqual(first.data, { visitId: first.data.visitId, member: false, source: 'NAVER', kind: 'VIEW' });
  await recordUsage(null, { kind: 'POST', target: '123' });
  assert.equal(calls[1].data.visitId, first.data.visitId);
  assert.equal(calls[1].data.target, '123');
  now += 60000;
  await recordUsage(null, { kind: 'PULSE' });
  await recordUsage(3232, { kind: 'MAP' });
  await recordUsage(8181, { kind: 'OBSERVATORY', target: 'seoul-1' });
  assert.deepEqual(calls[4].data, {
    visitId: saved.visitId, member: true, kind: 'OBSERVATORY', target: 'seoul-1', source: 'DIRECT',
  });
  assert.deepEqual(Object.keys(saved).sort(), ['lastAt', 'member', 'source', 'visitId']);
  now += 30 * 60000;
  await recordUsage(8181, { kind: 'VIEW' });
  assert.equal(new Set(calls.map(call => call.data.visitId)).size, 5);
});

test('입력 없는 탭과 숨겨진 탭을 활동으로 세지 않으며 정리 후 전송하지 않는다', t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'] });
  replace(t, 'document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  let pulses = 0;
  const stop = watchActivity(() => pulses++);
  t.mock.timers.tick(120000);
  assert.equal(pulses, 0);
  document.dispatchEvent(new Event('pointerdown'));
  document.dispatchEvent(new Event('scroll'));
  assert.equal(pulses, 1);
  t.mock.timers.tick(60000);
  assert.equal(pulses, 2);
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(300000);
  assert.equal(pulses, 2);
  stop();
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('keydown'));
  assert.equal(pulses, 2);
});

test('ISS 카드는 절반 이상이 연속 1초간 화면에 보였을 때 한 번만 집계한다', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  replace(t, 'document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  let count = 0;
  let show;
  replace(t, 'IntersectionObserver', class {
    constructor(callback) { show = ratio => callback([{ intersectionRatio: ratio }]); }
    observe() {}
    disconnect() {}
  });
  const stop = watchExposure({}, () => count++);
  show(0.49);
  t.mock.timers.tick(2000);
  show(1);
  t.mock.timers.tick(900);
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(2000);
  assert.equal(count, 0);
  document.visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(1000);
  show(1);
  t.mock.timers.tick(1000);
  assert.equal(count, 1);
  stop();
});
