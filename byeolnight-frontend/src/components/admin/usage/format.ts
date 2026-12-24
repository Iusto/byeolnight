// 서버가 한국 표준시로 전달한 날짜와 시간을 브라우저 시간대로 변환하지 않는다.
export function timestamp(value: string) {
  return value.replace('T', ' ').slice(0, 19);
}

export function duration(seconds: number) {
  const total = Math.round(seconds);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map(part => String(part).padStart(2, '0')).join(':');
}

export function numberText(value: number) {
  return value.toLocaleString();
}

export function percent(value: number, total: number) {
  return total ? `${Number((value * 100 / total).toFixed(1))}%` : '—';
}
