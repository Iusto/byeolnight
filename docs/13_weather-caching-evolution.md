# 날씨 캐시를 바꾼 이유와 갱신 정책

[관측 조건 API](../src/main/java/com/byeolnight/controller/weather/WeatherController.java) `GET /api/weather/observation?latitude=37.5665&longitude=126.9780`은 위치에 맞는 날씨와 별 관측 점수를 반환한다. 주요 도시 70곳을 미리 수집하고, 나머지 위치는 첫 요청에서 조회한다. 두 경로는 같은 로컬 캐시와 외부 API 호출 제한기를 쓴다.

## 설계가 바뀐 과정

| 단계 | 겪은 문제 | 다음 결정 |
|---|---|---|
| 요청마다 OpenWeather 호출 | 새로고침해도 외부 API를 기다렸다. 당시 브라우저에서 7초 이상 걸린 사례가 있었다. | 같은 지역의 응답을 재사용하기로 했다. |
| Redis에 요청 시 저장 (`69ff129`) | 0.2도 격자별로 만료 시간을 14~16분 사이에서 무작위로 정했다. 처음 보는 격자는 여전히 외부 응답을 기다렸고, 단일 서버에서 별도 캐시 서버와 통신해야 했다. | 로컬 캐시로 옮기고 주요 도시를 미리 수집했다. |
| 로컬 캐시와 사전 수집 (`e85c1c0` 이후) | 18개 도시부터 시작해 26개, 70개로 늘리고 격자를 0.01도로 좁혔다. 초기 `ConcurrentHashMap`은 오래된 데이터를 그대로 내주고 임의 좌표가 쌓여도 크기를 제한하지 않았다. | Caffeine으로 보존 시간과 항목 수를 제한했다. |
| 외부 API 장애 대응 | 수집 실패가 길어지면 마지막 성공값을 언제까지 보여줄지 정해야 했다. | 신선도와 보존 시간을 분리하고 응답에 `dataStatus`와 `lastSuccessfulAt`을 담았다. |

초기 개발 기록에는 좌표를 세밀하게 나눴을 때 적중률이 약 20%였다는 관찰도 있다. 당시 요청 분포와 원본 로그가 없어 [이전 EC2의 k6 측정 결과와 한계](./PERFORMANCE.md)와 직접 비교하기 어렵다.

## 좌표 하나가 응답이 되기까지

1. [`WeatherScheduler`](../src/main/java/com/byeolnight/service/weather/WeatherScheduler.java)는 기동 10초 뒤부터 30분 간격으로 [`WeatherCityConfig`](../src/main/java/com/byeolnight/config/WeatherCityConfig.java)의 70개 도시를 순서대로 수집한다. 기동 직후에는 아직 채워지지 않은 도시가 있을 수 있다.
2. [`CoordinateUtils`](../src/main/java/com/byeolnight/infrastructure/util/CoordinateUtils.java)는 위도와 경도를 각각 0.01도 단위로 반올림한다. 서울의 `37.5665, 126.9780`은 `wx:37.57:126.98`이 된다. 스케줄러는 설정된 도시 좌표로, [`WeatherService`](../src/main/java/com/byeolnight/service/weather/WeatherService.java)는 갱신이 필요할 때 반올림한 좌표로 OpenWeather에 요청한다. 격자 경계에 걸리면 두 지점이 가까워도 키가 다르다.
3. 두 경로 모두 [`ObservationScoreService`](../src/main/java/com/byeolnight/service/weather/ObservationScoreService.java)에서 구름량 55점, 가시거리 30점, 달 위상 15점을 상한으로 점수를 합산한다. 성공한 응답만 [`WeatherLocalCacheService`](../src/main/java/com/byeolnight/service/weather/WeatherLocalCacheService.java)에 저장한다.

## 마지막 성공값을 언제까지 쓸까

30분 주기에 수집 지연을 고려해 5분의 여유를 뒀다. **보존 한도 2시간은 마지막 저장 시점부터** 계산한다. Caffeine은 최대 10,000건을 보관하며 용량 초과나 앱 재시작으로 그 전에 데이터가 사라질 수 있다.

| 조회 시 캐시 상태 | 처리 | 외부 요청이 실패하면 |
|---|---|---|
| 저장 후 35분 이내 | `FRESH`를 즉시 반환 | 외부 요청 없음 |
| 35분 초과, 2시간 미만 | 요청 중에 한 번 갱신을 시도 | 마지막 성공값에 `STALE`을 표시하고 기존 성공 시각을 유지 |
| 처음 보는 키, 축출 또는 2시간 경과 | 외부에서 새로 조회 | `UNAVAILABLE`과 등급 `UNKNOWN`을 반환하고 관측 점수와 성공 시각은 `null`로 둠 |

스케줄러는 수집 중 오류가 나면 1초 뒤 한 번 더 시도한다. 두 번 모두 실패해도 캐시를 덮어쓰지 않고 다음 도시로 넘어간다. 요청 경로에서는 오래된 값을 곧바로 내보내지 않고 갱신을 기다리므로, 장애 중에는 `STALE` 응답도 느릴 수 있다.

## 도시 수가 늘면서 드러난 호출 제한 문제

수집 대상을 18개 도시에서 70개로 늘리는 동안 월간 호출량만 점검했다. 수집 성공 후 200ms씩 쉬는 방식은 응답 시간이 짧으면 초당 5회까지 요청할 수 있었다. 당시 설계 기준인 분당 60회 한도를 한 배치 안에서도 넘길 수 있었고, 사용자 조회와 재시도도 같은 계정의 한도를 썼다.

지금은 [`OpenWeatherClient`](../src/main/java/com/byeolnight/service/weather/OpenWeatherClient.java)가 모든 호출 전에 [`WeatherApiRateLimiter`](../src/main/java/com/byeolnight/service/weather/WeatherApiRateLimiter.java)의 허가를 기다린다. 평균 초당 0.8회(분당 48회), 호출 간격으로는 평균 1.25초다. 70건을 이 속도로 처리하는 데 필요한 시간은 단순 환산으로 약 87.5초다. 실제 소요 시간은 응답 지연과 다른 요청의 대기에 따라 달라진다.

이 제한과 캐시는 앱 인스턴스마다 따로 동작한다. 서버를 여러 대로 늘리면 계정 전체 호출량과 중복 수집부터 다시 계산해야 한다. 장애를 조사할 때는 `weather.api.rate_limit.wait`, `weather.api.http.429`, `weather.scheduler.refresh.retry`, `weather.scheduler.refresh.failure`를 함께 확인한다.

## 회귀 테스트

[테스트 코드](../src/test/java/com/byeolnight/service/weather)에서 캐시 만료·축출, 수집 실패 후 기존 값 보존, `STALE`과 `UNAVAILABLE` 구분, 호출 제한기 사용과 HTTP 429 집계를 확인한다.

```sh
sh ./gradlew test --tests '*Weather*Test' --tests '*CoordinateUtilsTest' --tests '*ObservationScoreServiceTest'
```
