import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { getSchema } from '@tiptap/core';
import { MarkdownManager } from '@tiptap/markdown';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
});
after(() => server.close());

const { editorExtensions } = await server.ssrLoadModule('/src/components/post/editorExtensions.ts');
const { getMarkdownImages, imageMarkdown, mergeImages, needsMarkdownMode, removeMarkdownImage, usedImages } =
  await server.ssrLoadModule('/src/components/post/postMarkdown.ts');
const { getImageDimensions } = await server.ssrLoadModule('/src/utils/imageUtils.ts');
const extensions = editorExtensions('', () => '');
const schema = getSchema(extensions);
const parser = new MarkdownManager({ extensions, markedOptions: { gfm: true, breaks: true } });
const file = { originalName: '달[1].png', url: 'https://cdn.example.org/moon.png', s3Key: 'images/moon.png' };

function roundTrip(markdown) {
  const doc = parser.parse(markdown);
  schema.nodeFromJSON(doc).check();
  const saved = parser.serialize(doc);
  schema.nodeFromJSON(parser.parse(saved)).check();
  return saved;
}

test('이미지 단독 문단과 문장 안의 이미지 모두 마크다운 크기를 보존한다', () => {
  for (const title of ['width=321', 'width=320 height=175']) {
    const image = imageMarkdown(file.url, file.originalName, title);
    for (const input of [image, `밤하늘\n\n${image}\n\n사진`, `시작 ${image} 끝`]) {
      const saved = roundTrip(input);
      assert.equal(saved, input);
      assert.deepEqual(getMarkdownImages(saved).map(image => image.url), [file.url]);
      assert.deepEqual(usedImages([file], saved, new Set()), [file]);
    }
  }
  assert.deepEqual(getImageDimensions('width=320 height=175'), { width: 320, height: 175 });
  assert.deepEqual(getImageDimensions('width=9999'), {});
});

test('기존 글의 제목, 강조, 취소선, 표, 체크박스 및 유튜브 링크를 유지한다', () => {
  const input = [
    '## 관측 기록', '**달** ~~구름~~ *별*', '- [x] 준비\n- [ ] 관측',
    '| 시간 | 위치 |\n| --- | --- |\n| 24 | 47 |', 'https://youtu.be/abcde123456',
  ].join('\n\n');
  assert.equal(needsMarkdownMode(input), false);
  const saved = roundTrip(input);
  for (const value of ['## 관측 기록', '**달**', '~~구름~~', '*별*', '[x] 준비', '[ ] 관측', 'youtu.be/abcde123456']) {
    assert.ok(saved.includes(value), value);
  }
  assert.match(saved, /\|\s*24\s*\|\s*47\s*\|/);
});

test('HTML, 참조형 및 링크 이미지도 첨부 키를 보존하고 선택 삭제한다', () => {
  const { url } = file;
  const samples = [
    [`<div>앞<img alt="달" src="${url}" width="320">뒤</div>`, '<div>앞뒤</div>'],
    [`![달][사진]\n\n[사진]: ${url}`, `\n\n[사진]: ${url}`],
    [`[![달](${url})](https://example.org)`, ''],
  ];
  for (const [input, expected] of samples) {
    assert.equal(needsMarkdownMode(input), true);
    assert.deepEqual(usedImages([file], input, new Set()), [file]);
    const removed = removeMarkdownImage(input, file);
    assert.equal(removed, expected);
    assert.deepEqual(usedImages([file], removed, new Set()), []);
  }
});

test('중복 URL은 S3 키가 있는 항목을 우선하고 삭제·실행 취소 및 본문 밖 첨부를 반영한다', () => {
  const keyed = mergeImages([{ ...file, s3Key: '' }, file, { ...file, s3Key: '' }]);
  assert.deepEqual(keyed, [file]);
  const original = imageMarkdown(file.url, '달', 'width=120 height=240');
  const sample = '`' + original + '`';
  const content = [original, sample, original].join('\n');
  const removed = removeMarkdownImage(content, file);
  assert.equal(removed, '\n' + sample + '\n');
  assert.deepEqual(usedImages(keyed, removed, new Set()), []);
  assert.deepEqual(usedImages(keyed, content, new Set()), keyed);
  assert.deepEqual(usedImages(keyed, removed, new Set([file.url])), keyed);
});

test('쿼리·프래그먼트가 바뀌어도 같은 호스트와 경로의 서버 첨부만 보존하고 삭제한다', () => {
  const query = { ...file, s3Key: '', url: file.url + '?size=320' };
  const fragment = { ...file, s3Key: '', url: file.url + '#moon' };
  const external = { ...file, s3Key: '', url: 'https://other.example.org/moon.png' };
  const first = imageMarkdown(query.url);
  const second = imageMarkdown(fragment.url);
  const other = imageMarkdown(external.url);
  for (const attachment of [file, { ...file, s3Key: '', id: 13 }]) {
    assert.deepEqual(mergeImages([query, fragment, attachment, external]), [attachment, external]);
    assert.deepEqual(usedImages([attachment], first, new Set()), [attachment]);
    assert.deepEqual(usedImages([attachment], second, new Set()), [attachment]);
    assert.deepEqual(usedImages([attachment], other, new Set()), []);
    assert.equal(removeMarkdownImage(first + second + other, attachment), other);
  }
  assert.deepEqual(mergeImages([query, fragment]), [query, fragment]);
  assert.deepEqual(usedImages([query, fragment], first, new Set()), [query]);
  assert.equal(removeMarkdownImage(first + second, query), second);
});
