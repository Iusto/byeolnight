import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api') },
});
after(() => server.close());

const { default: i18n } = await server.ssrLoadModule('/src/i18n/index.ts');
const { default: AdminUsagePage } = await server.ssrLoadModule('/src/pages/admin/AdminUsagePage.tsx');
const { getUsageReport } = await server.ssrLoadModule('/src/lib/api/admin.ts');
const { default: http } = await server.ssrLoadModule('/src/lib/axios.ts');

const now = '2026-12-24T10:20:30.123';
const member = { userId: 13, nickname: '샛별', lastSeenAt: now, device: 'MOBILE', browser: 'CHROME' };
const summary = {
  asOf: now, trackingSince: now, visits: 9, members: 4, guests: 3, authors: 1, repeatMembers: 2,
  newMembers: 3, returningMembers: 1, signups: 5, returnedSignups: 1, averageSeconds: 65,
  trend: [{ date: '2026-12-24', members: 4, guests: 3, visits: 9 }], hours: [{ day: 4, hour: 10, count: 9 }],
  devices: [{ label: 'MOBILE', count: 9 }], browsers: [{ label: 'CHROME', count: 9 }],
  sources: [{ label: 'GOOGLE', count: 9 }],
};

function render(tab, filter, data) {
  const client = new QueryClient();
  client.setQueryData(['admin', 'usage', filter], { type: filter.type, data });
  try {
    return renderToStaticMarkup(h(QueryClientProvider, { client },
      h(StaticRouter, { location: `/admin/usage?tab=${tab}` }, h(AdminUsagePage))));
  } finally {
    client.clear();
  }
}

test('관리자 이용 현황의 아홉 탭은 해당 통계와 한국 시각을 표시한다', async () => {
  await i18n.changeLanguage('ko');
  const cases = [
    ['live', { type: 'live' }, { asOf: now, members: 1, guests: 0, recent: [member] }, /2026-12-24 10:20:30/],
    ['members', { type: 'members', q: '', days: 30, page: 0 },
      { total: 23, items: [{ ...member, visits: 3, visitDays: 2, active: true }] }, /샛별님의 방문 이력/],
    ['inactive', { type: 'inactive', q: '', threshold: 30, page: 0 },
      { total: 1, trackingSince: now, items: [{ ...member, createdAt: now, lastSeenAt: null }] }, /보관 기록 없음/],
    ['security', { type: 'security', days: 30, page: 0 },
      { total: 0, failures: 0, abnormal: 0, blocks: 0, items: [] }, /\/admin\/ips/],
    ['content', { type: 'content', days: 30 },
      { posts: [], features: [{ label: 'ISS', count: 8 }], observatories: [
        { label: 'not-in-catalog', count: 50 }, { label: 'nowon-cosmos', count: 1 },
      ] }, /노원천문우주과학관/],
    ...[['trends', /2명이 선택한 기간에 2회/], ['times', /00:01:05/], ['sources', /구글/], ['devices', /Chrome/]]
      .map(([tab, expected]) => [tab, { type: 'summary', days: 30, interval: 'DAY' }, summary, expected]),
  ];
  for (const [tab, filter, data, expected] of cases) {
    const html = render(tab, filter, data);
    assert.equal(html.match(/role="tab"/g)?.length, 9);
    assert.match(html, expected, tab);
    if (tab === 'content') assert.doesNotMatch(html, /not-in-catalog|nowon-cosmos/);
    assert.doesNotMatch(html, /NaN|undefined|adminUsage\./);
  }
});

test('회원 이력 요청은 회원 번호를 경로로 전달하고 조회 기간과 페이지를 유지한다', async () => {
  const filter = { type: 'visits', userId: 13, days: 90, page: 2 };
  const signal = new AbortController().signal;
  const previous = http.defaults.adapter;
  try {
    http.defaults.adapter = async config => {
      assert.equal(config.url, '/admin/usage/members/13/visits');
      assert.deepEqual(config.params, { days: 90, page: 2 });
      assert.equal(config.signal, signal);
      return { config, status: 200, data: { success: true, data: { total: 40, items: [] } } };
    };
    assert.deepEqual(await getUsageReport(filter, signal), { type: 'visits', data: { total: 40, items: [] } });
    http.defaults.adapter = async config => ({ config, status: 200, data: { success: false } });
    await assert.rejects(getUsageReport(filter, signal));
  } finally {
    http.defaults.adapter = previous;
  }
});
