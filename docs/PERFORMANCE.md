# 성능 측정과 재현 방법

## 날씨와 ISS 캐시 부하 테스트

이전 EC2 환경에서 Spring Boot 애플리케이션과 별도의 EC2 t3.micro에 k6를 띄워 측정했다. 당시 기록은 30초 동안 가상 사용자(VU)를 150명까지 늘리고 2분간 유지한 결과다. **현재 Lightsail의 처리 용량은 이 수치로 판단할 수 없다.**

| 당시 측정 항목 | [날씨 캐시](./13_weather-caching-evolution.md) | [ISS 패스 캐시](./15_iss-pass-prediction.md) |
|---|---:|---:|
| 총 요청 | 316,953건 | 290,792건 |
| 초당 처리량 | 2,112건 | 1,938건 |
| 에러율 | 0% | 0% |
| 평균 응답 시간 | 20.16ms | 24.05ms |
| p95 응답 시간 | 49.29ms | 51.15ms |
| 목표 p95 < 50ms | 통과 | **실패** |
| Actuator hit / miss | 316,953 / 0 | 290,778 / 14 |

### 결과 해석

- **날씨**는 미리 수집한 70개 도시 좌표만 조회했다. 적중률 100%는 해당 실행에서 관측한 값이다. 실제 사용자의 위치 분포, 첫 조회, 오래된 데이터 갱신, 외부 API 장애 시 지연은 측정하지 않았다.
- **ISS**는 국내 약 25개 1도 격자 키를 대상으로 조회했다. p95가 목표를 1.15ms 넘었다. 미스는 총 14건(약 0.005%)이었다. 개별 요청의 캐시 상태와 지연 시간을 연결한 자료가 없어 미스가 원인인지는 알 수 없다.
- 측정 시간이 짧고 부하 생성기의 CPU 사용률과 소켓 오류를 기록하지 않았다. 생성기 병목이나 버스터블 인스턴스의 CPU 크레딧 영향을 분리하기 어렵다. 응답이 늦어지면 다음 요청도 늦게 출발하는 효과(coordinated omission)도 보정하지 않았다.
- 같은 조건에서 캐시를 끈 대조군이 없어 개선 배수는 산출하지 않았다. 장기 부하를 검증하려면 고정 성능 생성기에서 최소 30분간 요청을 보내고 양쪽 자원 사용량과 캐시 상태별 지연 분포를 함께 기록한다.

### 현재 스크립트로 다시 측정하기

현재 [날씨](../k6/scripts/weather-cache.js)와 [ISS](../k6/scripts/iss-cache.js) 스크립트는 2분 30초 동안 `10 → 50 → 50 → 100 → 0` VU를 목표로 한다. **최대 100 VU**이므로 그대로 실행하면 위 150 VU 기록과 조건이 다르다.

격리된 테스트 앱을 준비한다. 날씨는 `weather.api.url`을 로컬 모의 서버로 지정하고 70개 도시 수집 완료를 확인한다. ISS는 측정 시각이 유효한 TLE와 실제 예보 응답을 확인한다. 저장소 루트에서 각 시나리오를 따로 실행한다.

```sh
k6 run -e BASE_URL=http://localhost:8080 k6/scripts/weather-cache.js
k6 run -e BASE_URL=http://localhost:8080 k6/scripts/iss-cache.js
k6 run -e BASE_URL=http://localhost:8080 -e RADIUS_KM=8 k6/scripts/weather-hitrate.js
```

| 스크립트 | 확인할 내용 |
|---|---|
| `weather-cache.js` | [도시 좌표](../k6/lib/config.js)를 조회한 뒤 3 VU가 미등록 지역을 각 2번 조회한다. `hit_duration`과 `miss_duration`은 시나리오별 집계다. |
| `iss-cache.js` | 주요 도시를 반복 조회한다. `hit_duration`에 최초 계산도 들어갈 수 있다. HTTP 200과 `messageKey` 존재만으로 예보 성공을 판정할 수 없어 `nextPassTime`도 확인한다. |
| [`weather-hitrate.js`](../k6/scripts/weather-hitrate.js) | 도시 순서에 가중치를 주고 기본 반경 8km 안에서 좌표를 분산한다. 3분간 최대 50 VU로 실행한다. 다른 실행이 채운 키의 영향을 줄이려면 앱을 재시작한 뒤 같은 준비 조건에서 측정한다. |

실제 적중 여부는 테스트 앱의 Actuator에서 실행 전후 `cache.weather.hit`, `cache.weather.miss`, `cache.iss.hit`, `cache.iss.miss`의 차이로 확인한다. `weather-hitrate.js`는 카운터를 읽지 못하면 적중률 집계를 건너뛴다. `cache.weather.stale`은 이 스크립트의 분모에서 빠지므로 갱신 시도 건수를 따로 확인한다.

## 기타 측정 기록

- **채팅 이력**은 MySQL 8.0에 메시지 30만 건을 넣어 재현했다. `id < 150000`에서 30건을 읽을 때 정렬 키를 커서와 같은 `id`로 바꾸자 스캔 행은 150,045행에서 44행으로, 실행 시간은 154ms에서 0.056ms로 줄었다. 200페이지 순회에서 중복 5건과 영구 누락 2건이 모두 사라졌다. 방별 복합 인덱스 효과는 [실행 계획 비교](./16_chat-cursor-pagination.md)와 [재현 SQL](./sql/chat-pagination/README.md)에서 따로 확인할 수 있다.
- **테스트 빌드**는 Gradle 병렬 실행 적용 전 27초, 적용 후 13초로 기록했다. 당시 실행 환경과 반복 측정값이 없어 현재 빌드의 기준으로 쓰기 어렵다.

[파일 검열과 S3 업로드](./11_image-upload-pipeline.md), [인증 메일 비동기 처리](./12_email-async-processing.md)는 각 설계 문서에서 처리 순서와 비용을 설명한다.
