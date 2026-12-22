import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());

const { default: i18n } = await server.ssrLoadModule('/src/i18n/index.ts');

test('지역 코드가 포함된 언어로 전환해도 천문대 수를 해당 언어로 표시한다', async () => {
  for (const [locale, expected] of [
    ['ko-KR', '등록된 천문대 37곳'],
    ['en-US', 'Listed observatories: 37'],
    ['ja-JP', '掲載中の天文台 37か所'],
  ]) {
    await i18n.changeLanguage(locale);
    assert.equal(i18n.t('observatories.count', { count: 37 }), expected);
  }
});

test('지원하지 않는 언어는 한국어로 표시한다', async () => {
  await i18n.changeLanguage('de-DE');
  assert.equal(i18n.resolvedLanguage, 'ko');
  assert.equal(i18n.t('observatories.title'), '천문대 지도');
});
