import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendMessage, prependHistory, syncChatScroll } from '../src/components/chat/chatHistory.ts';

const message = id => ({ id: String(id), message: `message ${id}` });
const page = (first, count = 20) => Array.from({ length: count }, (_, index) => message(first + index));

test('keeps the previous first row in place across three history requests', () => {
  const list = { firstElementChild: { offsetTop: 8 }, scrollTop: 0, scrollHeight: 1800, contains: () => true };
  let first = syncChatScroll(list, null, true);
  assert.equal(list.scrollTop, 1800);

  for (const height of [1492, 1720, 818]) {
    list.scrollTop = 0;
    list.scrollHeight += height;
    first.offsetTop += height;
    list.firstElementChild = { offsetTop: 8 };
    first = syncChatScroll(list, first, false);
    assert.equal(list.scrollTop, height);
  }
});

test('accounts only for rows above the reader when a live message arrives during a request', () => {
  const first = { offsetTop: 0 };
  const list = { firstElementChild: first, scrollTop: 108, scrollHeight: 1920, contains: row => row === first };
  syncChatScroll(list, first, false);
  assert.equal(list.scrollTop, 108);
  first.offsetTop = 740;
  list.firstElementChild = { offsetTop: 0 };
  list.scrollHeight += 740 + 120;
  syncChatScroll(list, first, false);
  assert.equal(list.scrollTop, 848);
});

test('retains older rows while reading and allows paging back after the live window advances', () => {
  const history = { messages: page(1, 75), hasMoreHistory: false };
  const reading = appendMessage(history, message(76), false);
  assert.deepEqual(reading.messages, page(1, 76));
  assert.equal(reading.hasMoreHistory, false);

  const latest = appendMessage(reading, message(77), true);
  assert.equal(latest.hasMoreHistory, true);
  assert.equal(latest.messages[0].id, '27');
  const previous = prependHistory(latest, page(7));
  assert.deepEqual(previous.messages, page(7, 71));
  const all = prependHistory(previous, page(1, 6));
  assert.deepEqual(all.messages, page(1, 77));
  assert.equal(all.hasMoreHistory, false);
});

test('merges overlapping initial history and live delivery without dropping or duplicating messages', () => {
  const current = { messages: [message(20), message(21)], hasMoreHistory: false };
  const merged = prependHistory(current, page(1));
  assert.deepEqual(merged.messages, page(1, 21));
  assert.equal(merged.hasMoreHistory, true);
  assert.equal(appendMessage(merged, message(21), true), merged);
});
