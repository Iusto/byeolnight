import { isVisitNote, type Observatory } from '../types/observatory';

const MAX_BYTES = 1024 * 1024;
const CACHE_KEY = 'byeolnight.observatories.v1';

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSourceUrl(value: unknown): boolean {
  if (!isText(value) || !/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}

function isVerificationDate(value: unknown, today: string): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

function isObservatory(value: unknown, today: string): value is Observatory {
  if (!value || typeof value !== 'object') return false;
  const site = value as Record<string, unknown>;
  const notes = site.visitNotes;
  return typeof site.id === 'string' && /^[a-z0-9-]+$/.test(site.id)
    && isText(site.name) && isText(site.region) && isText(site.address)
    && typeof site.latitude === 'number' && site.latitude >= 32 && site.latitude <= 39.5
    && typeof site.longitude === 'number' && site.longitude >= 124 && site.longitude <= 132.1
    && isSourceUrl(site.visitUrl) && isSourceUrl(site.coordinateSourceUrl)
    && isVerificationDate(site.verifiedAt, today)
    && (site.autoVerified === undefined || typeof site.autoVerified === 'boolean')
    && (notes === undefined || (Array.isArray(notes) && notes.length <= 3
      && new Set(notes).size === notes.length && notes.every(isVisitNote)));
}

export function parseObservatoryCatalog(text: string): Observatory[] {
  if (text.length > MAX_BYTES || new TextEncoder().encode(text).byteLength > MAX_BYTES) {
    throw new Error('Observatory catalog too large');
  }
  const value: unknown = JSON.parse(text);
  if (!Array.isArray(value) || value.length < 1 || value.length > 500) throw new Error('Invalid catalog size');
  const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (!value.every(site => isObservatory(site, today)) || new Set(value.map(site => site.id)).size !== value.length) {
    throw new Error('Invalid observatory catalog');
  }
  return value;
}

export function readSavedCatalog(): Observatory[] | undefined {
  try {
    const text = localStorage.getItem(CACHE_KEY);
    if (text) return parseObservatoryCatalog(text);
  } catch {
    // 저장소 접근이 차단되거나 기존 자료가 손상된 경우 서버에서 다시 읽는다.
  }
}

export async function loadObservatoryCatalog(signal: AbortSignal): Promise<Observatory[]> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 5000);
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  try {
    const response = await fetch('/api/public/observatories', {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-cache',
      signal: controller.signal,
    });
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (response.status !== 200 || mime !== 'application/json' || !response.body) throw new Error('Catalog request failed');
    if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('Observatory catalog too large');

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let bytes = 0;
    let text = '';
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.byteLength;
      if (bytes > MAX_BYTES) throw new Error('Observatory catalog too large');
      text += decoder.decode(result.value, { stream: true });
    }
    text += decoder.decode();
    const sites = parseObservatoryCatalog(text);
    try {
      localStorage.setItem(CACHE_KEY, text);
    } catch {
      // 저장 공간이 부족해도 방금 확인한 자료를 이번 방문에 사용한다.
    }
    return sites;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
    controller.abort();
  }
}
