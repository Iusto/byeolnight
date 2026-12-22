import type { ChatMessage } from './chatTypes';

export const HISTORY_PAGE_SIZE = 20;
const MAX_PREVIOUS_MESSAGES = 50;

export interface ChatHistory {
  messages: ChatMessage[];
  hasMoreHistory: boolean;
}

export function prependHistory(current: ChatHistory, page: ChatMessage[]): ChatHistory {
  // 첫 조회와 실시간 수신이 겹쳐도 같은 메시지를 두 번 표시하지 않는다.
  const pageIds = new Set(page.map(message => message.id).filter(Boolean));
  return {
    messages: [...page, ...current.messages.filter(message => !pageIds.has(message.id))],
    hasMoreHistory: page.length === HISTORY_PAGE_SIZE,
  };
}

export function appendMessage(current: ChatHistory, message: ChatMessage, followLatest: boolean): ChatHistory {
  const { messages, hasMoreHistory } = current;
  if (message.id && messages.some(item => item.id === message.id)) return current;

  // 과거 대화를 읽을 때는 화면에 보이는 메시지를 잘라내지 않는다.
  const trim = followLatest && messages.length > MAX_PREVIOUS_MESSAGES;
  return {
    messages: [...(trim ? messages.slice(-MAX_PREVIOUS_MESSAGES) : messages), message],
    hasMoreHistory: trim || hasMoreHistory,
  };
}

export function syncChatScroll(list: HTMLElement, previousFirst: HTMLElement | null, followLatest: boolean) {
  const first = list.firstElementChild as HTMLElement | null;
  if (followLatest) {
    list.scrollTop = list.scrollHeight;
  } else if (first && previousFirst && first !== previousFirst && list.contains(previousFirst)) {
    // 이전 첫 메시지 앞에 추가된 높이만 보정한다. 동시에 도착한 새 글은 제외한다.
    list.scrollTop += previousFirst.offsetTop - first.offsetTop;
  }
  return first;
}
