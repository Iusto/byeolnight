// 자동 API 요청과 무관하게 보이는 탭에서 실제 입력이 있었던 경우에만 갱신한다.
export function watchActivity(onActive: () => void) {
  let pending = false;
  let lastSent = Date.now();
  const pulse = () => {
    if (!pending || document.visibilityState !== 'visible' || Date.now() - lastSent < 60000) return;
    pending = false;
    lastSent = Date.now();
    onActive();
  };
  const activity = () => {
    pending = document.visibilityState === 'visible';
    pulse();
  };
  const events = ['pointerdown', 'keydown', 'scroll', 'visibilitychange'];
  events.forEach(name => document.addEventListener(name, activity, { passive: true, capture: true }));
  const interval = setInterval(pulse, 60000);
  return () => {
    events.forEach(name => document.removeEventListener(name, activity, { capture: true }));
    clearInterval(interval);
  };
}

// 스크롤 도중 잠시 노출되거나 백그라운드에서 그려진 카드는 제외한다.
export function watchExposure(element: Element, onView: () => void) {
  if (typeof IntersectionObserver === 'undefined') return;
  let inView = false;
  let finished = false;
  let timer: ReturnType<typeof setTimeout>;
  const check = () => {
    clearTimeout(timer);
    if (finished || !inView || document.visibilityState !== 'visible') return;
    timer = setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      stop();
      onView();
    }, 1000);
  };
  const observer = new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].intersectionRatio >= 0.5;
    check();
  }, { threshold: 0.5 });
  const stop = () => {
    finished = true;
    observer.disconnect();
    document.removeEventListener('visibilitychange', check);
    clearTimeout(timer);
  };
  observer.observe(element);
  document.addEventListener('visibilitychange', check);
  return stop;
}
