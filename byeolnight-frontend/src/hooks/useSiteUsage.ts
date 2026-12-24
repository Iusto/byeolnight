import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { recordUsage, type UsageEvent } from '../lib/api/usage';
import { watchActivity, watchExposure } from '../utils/usageActivity';

function useVisitor() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading || (user && user.role !== 'USER') ||
    /^\/(admin|login|signup|oauth|password-reset|unauthorized)(\/|$)/i.test(pathname)) return undefined;
  return user?.id ?? null;
}

// 숨긴 탭의 선로딩은 실제로 탭을 열 때까지 집계하지 않는다.
function useVisibleHit(userId: number | null | undefined, event: UsageEvent | null) {
  const { pathname } = useLocation();
  const sent = useRef<string | null>(null);
  const kind = event?.kind;
  const target = event && 'target' in event ? event.target : undefined;
  useEffect(() => {
    if (!kind || userId === undefined) {
      sent.current = null;
      return;
    }
    const key = [userId, pathname, kind, target].join(':');
    const submit = () => {
      if (document.visibilityState !== 'visible' || sent.current === key) return;
      sent.current = key;
      void recordUsage(userId, { kind, target });
    };
    submit();
    document.addEventListener('visibilitychange', submit);
    return () => document.removeEventListener('visibilitychange', submit);
  }, [userId, pathname, kind, target]);
}

export function useSiteUsage() {
  const { pathname } = useLocation();
  const userId = useVisitor();
  // 게시글은 정상적으로 불러온 뒤 상세 화면에서 한 번만 기록한다.
  const post = /^\/posts\/\d+\/?$/i.test(pathname);
  const map = /^\/observatories\/?$/i.test(pathname);
  useVisibleHit(userId, post ? null : { kind: map ? 'MAP' : 'VIEW' });

  useEffect(() => {
    if (userId === undefined) return;
    return watchActivity(() => void recordUsage(userId, { kind: 'PULSE' }));
  }, [userId]);
}

export function usePostUsage(postId?: number) {
  useVisibleHit(useVisitor(), postId > 0 && Number.isSafeInteger(postId)
    ? { kind: 'POST', target: String(postId) } : null);
}

export function useObservatoryUsage(siteId?: string) {
  useVisibleHit(useVisitor(), siteId && /^[a-z0-9-]{1,80}$/.test(siteId)
    ? { kind: 'OBSERVATORY', target: siteId } : null);
}

// 홈 자동 조회와 구분하기 위해 실제 예보의 절반 이상이 1초간 보인 경우만 센다.
export function useIssUsage(ready: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const userId = useVisitor();
  useEffect(() => {
    const element = ref.current;
    if (!ready || userId === undefined || !element || sent.current) return;
    return watchExposure(element, () => {
      sent.current = true;
      void recordUsage(userId, { kind: 'ISS' });
    });
  }, [ready, userId]);
  return ref;
}
