const VISIT_KEY = 'byeolnight.visit.v1';
const IDLE_LIMIT = 30 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SOURCES = ['DIRECT', 'GOOGLE', 'NAVER', 'SOCIAL', 'OTHER'] as const;
type Source = typeof SOURCES[number];
type Visit = { visitId: string; lastAt: number; member: boolean; source: Source };
export type UsageEvent =
  | { kind: 'VIEW' | 'PULSE' | 'MAP' | 'ISS' }
  | { kind: 'POST' | 'OBSERVATORY'; target: string };

// 계정 전환 판별에만 쓰며 회원 번호는 저장소나 요청 본문에 넣지 않는다.
let currentUser: number | null | undefined;
let visit: Visit | undefined;

export function classifySource(referrer: string, origin: string): Source {
  if (!referrer) return 'DIRECT';
  try {
    const url = new URL(referrer);
    if (url.origin === origin) return 'DIRECT';
    const host = url.hostname;
    const matches = (domain: string) => host === domain || host.endsWith('.' + domain);
    if (['google.com', 'google.co.kr', 'google.co.jp'].some(matches)) return 'GOOGLE';
    if (matches('naver.com') || matches('naver.me')) return 'NAVER';
    if (['instagram.com', 'facebook.com', 'twitter.com', 'x.com', 't.co', 'kakao.com',
      'youtube.com', 'youtu.be', 'threads.net', 'threads.com', 'tiktok.com'].some(matches)) return 'SOCIAL';
  } catch {
    // 해석할 수 없는 주소는 분류 정보만 남긴다.
  }
  return 'OTHER';
}

function loadVisit(): Visit | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VISIT_KEY) || 'null');
    if (typeof saved?.visitId === 'string' && UUID.test(saved.visitId) &&
      Number.isFinite(saved.lastAt) && typeof saved.member === 'boolean' && SOURCES.includes(saved.source)) {
      return saved;
    }
  } catch {
    // 저장소가 차단된 경우 현재 페이지의 메모리만 사용한다.
  }
}

function randomVisitId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  // 구형 브라우저에서도 동일한 UUID v4 형식을 사용한다.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (byte, index) =>
    ([4, 6, 8, 10].includes(index) ? '-' : '') + byte.toString(16).padStart(2, '0')).join('');
}

const koreanDay = (time: number) => Math.floor((time + 9 * 3600000) / 86400000);

function getVisit(userId: number | null): Visit {
  const now = Date.now();
  const member = userId !== null;
  const previous = visit ?? loadVisit();
  if (!previous || previous.member !== member || (currentUser !== undefined && currentUser !== userId)
    || now < previous.lastAt || now - previous.lastAt >= IDLE_LIMIT || koreanDay(now) !== koreanDay(previous.lastAt)) {
    const source = visit ? 'DIRECT' : classifySource(document.referrer, location.origin);
    visit = { visitId: randomVisitId(), lastAt: now, source, member };
  } else {
    visit = { visitId: previous.visitId, lastAt: now, source: previous.source, member };
  }
  currentUser = userId;
  try {
    sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit));
  } catch {
    // 저장 실패 시에도 같은 문서 안에서 방문을 중복 생성하지 않는다.
  }
  return visit;
}

// 통계 전송 실패로 로그인 갱신이나 점검 화면 이동이 발생하지 않도록 별도 요청을 보낸다.
export async function recordUsage(userId: number | null, event: UsageEvent) {
  if (document.visibilityState !== 'visible') return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const { visitId, member, source } = getVisit(userId);
    const target = 'target' in event ? event.target : undefined;
    const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
    await fetch(base + '/public/usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitId, member, source, kind: event.kind, target }),
      credentials: 'include',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
  } catch {
    // 통계 전송은 사용자 동작을 방해하지 않고 재시도하지 않는다.
  } finally {
    clearTimeout(timeout);
  }
}
