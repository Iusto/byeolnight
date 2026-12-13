# 국제우주정거장(ISS) 통과 예보

[관측 API](../src/main/java/com/byeolnight/controller/weather/WeatherController.java) `GET /api/weather/iss?latitude=37.5665&longitude=126.9780`은 관측 위치에서 ISS가 다음에 지평선 위로 올라오는 시각과 방향을 계산한다. **육안으로 볼 수 있는지는 별도로 판단해야 한다.** 예보 등급에는 최대 고도각만 쓰며 구름, 주변 밝기, ISS의 일조 여부는 반영하지 않는다.

## 예보가 바뀐 과정

| 시점 | 구현과 한계 |
|---|---|
| 초기 화면 | 관측 위치와 관계없이 현재 시각에서 2시간 30분 뒤, 북동쪽, 5~7분, `GOOD`을 표시했다. |
| 궤도 계산 도입 | CelesTrak에서 궤도 데이터(TLE)를 받아 SGP4로 위치별 통과 구간을 계산했다. 수집이나 계산에 실패하면 3시간 뒤라는 임의의 예보가 계속 표시됐다. |
| 2026-11-01 장애 대응 이후 | 공급원을 이중화하고 마지막 정상 TLE를 디스크에 보존한다. 유효한 데이터로 예측할 수 없으면 예보 필드를 비워 화면에 조회 불가 상태를 표시한다. |

## 궤도 데이터 수집과 복원

[`TleFetchService`](../src/main/java/com/byeolnight/service/weather/TleFetchService.java)는 화면 요청과 외부 통신을 분리한다. TLE는 위성의 특정 시점 궤도를 두 줄에 기록한 데이터다. 첫 줄의 기준 시각(epoch)으로 사용 가능 기간을 판단한다.

1. **기동** 시 `init()`이 마지막 정상 파일을 읽고 유효하면 메모리에 복원한다. 외부 통신은 시작 1초 뒤 스케줄러가 맡는다.
2. **수집** 시 [CelesTrak](https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE)을 먼저 조회한다. 연결 실패, 비정상 응답, 유효기간 초과 시 [AMSAT](https://www.amsat.org/tle/dailytle.txt)을 조회한다. 연결 제한은 3초, 요청 제한은 5초다. CelesTrak이 HTTP 200 이외의 상태를 반환하면 해당 프로세스에서는 이후 AMSAT만 조회한다. 재시작 전에 오류 원인을 확인한다.
3. **검증** 시 위성 번호가 `25544`인 연속된 두 줄과 앞의 이름을 추출한다. 기준 시각으로부터 72시간이 지났거나 기준 시각이 현재보다 1시간 넘게 미래라면 거부한다. 파일을 읽거나 메모리에서 꺼낼 때도 이 조건을 적용한다. 72시간은 서비스에서 정한 사용 상한이다.
4. **저장** 시 정상 데이터로 메모리의 `AtomicReference`를 갱신하고 임시 파일을 쓴 뒤 기존 파일을 교체한다. 파일 저장이 실패해도 메모리 갱신은 유지된다. `iss.tle.cache-file`의 기본값은 `./data/iss/last-normal.tle`이다. [Compose](../docker-compose.yml)의 `iss_tle_data` 볼륨이 `/app/data/iss`를 보존한다. 볼륨을 삭제하면 이 파일도 사라진다.
5. **다음 수집** 시점이 됐는지 확인하는 작업은 직전 작업 종료 후 1분 간격으로 실행한다. 성공하면 12시간 뒤, 두 공급원에서 모두 데이터를 얻지 못하면 2시간 뒤부터 다시 시도한다. 실패 시에는 유효기간이 남아 있는 기존 데이터를 계속 쓴다.

## 좌표별 통과 시각 계산

[`IssService`](../src/main/java/com/byeolnight/service/weather/IssService.java)는 `getIssTle()`로 메모리의 궤도 데이터를 먼저 확인한다. TLE가 만료되면 예전 계산 결과가 남아 있어도 반환하지 않는다.

1. 위도와 경도를 각각 정수로 반올림해 1도 격자 키를 만든다. 서울 예시의 키는 `iss:38:127`이다. 같은 격자에서는 먼저 계산한 위치의 결과를 공유하므로 실제 위치에 따라 오차가 생길 수 있다.
2. 유효한 결과가 없으면 [`predict4java`](../build.gradle)의 `GroundStationPosition`에 요청 좌표와 해발 0m를 전달한다. `PassPredictor.nextSatPass`가 SGP4로 다음 통과의 시작·종료 시각, 출현 방위각, 최대 고도각을 계산한다.
3. 계산에 성공하면 `ConcurrentHashMap`에 저장한다. 조회할 때 **저장 후 2시간을 넘기거나 예보 시작 시각에 도달하면** 다시 계산한다. 새 TLE를 수집했다고 기존 격자 캐시가 즉시 초기화되지는 않는다.
4. 현재 고도는 패스 캐시 적중 여부와 관계없이 유효한 TLE로 `getSatPos`를 호출해 별도로 계산한다. [k6 측정 결과와 한계](./PERFORMANCE.md)의 ISS 적중 수는 통과 예보 캐시 기준이다.

## API 응답 읽기

| [응답 필드](../src/main/java/com/byeolnight/dto/weather/IssObservationResponse.java) | 의미 |
|---|---|
| `nextPassDate`, `nextPassTime` | 시작 일시를 한국 시간(`Asia/Seoul`)의 `yyyy-MM-dd`와 `HH:mm`으로 표시 |
| `nextPassDirection` | 출현 방위각을 북쪽부터 시계 방향으로 8등분한 방향 |
| `estimatedDuration` | 시작과 종료 시각의 차이를 분 단위로 내림 |
| `maxElevation`, `visibilityQuality` | 최대 고도각이 60° 이상이면 `EXCELLENT`, 30° 이상이면 `GOOD`, 10° 이상이면 `FAIR`, 그 미만이면 `POOR` |
| `currentAltitudeKm`, `currentVelocityKmh` | 고도 계산 실패 시 기본값 408km를 사용하며 속도는 27,600km/h로 고정 |

정상 예보는 `messageKey`가 `iss.detailed_status`다. TLE가 없거나 다음 통과를 계산할 수 없으면 `iss.unavailable`, 서비스의 최상위 예외 처리에서는 `iss.fallback`을 반환한다. 양쪽 모두 예보 시각·방향·지속 시간·고도각·등급은 `null`이다. [`IssTracker`](../byeolnight-frontend/src/components/ui/IssTracker.tsx)는 `nextPassTime`이 없으면 조회 불가 안내를 표시한다. 고도와 속도 숫자만으로 예보 성공을 판단할 수 없다.

## 검증과 장애 확인

[`TleFetchServiceTest`](../src/test/java/com/byeolnight/service/weather/TleFetchServiceTest.java)는 공급원 전환, 재시도 제한, 파일 복원과 만료를 검증한다. [`IssServiceTest`](../src/test/java/com/byeolnight/service/weather/IssServiceTest.java)는 서울·부산·제주 좌표의 계산 경로, 방향과 등급, 캐시 공유와 예보 실패 처리를 다룬다.

```sh
sh ./gradlew test --tests '*TleFetchServiceTest' --tests '*IssServiceTest'
```

단위 테스트와 별도로 배포 대상 서버의 네트워크와 저장소를 확인한다.

1. 다음 명령으로 AMSAT 응답에 ISS 이름과 `1 25544`, `2 25544` 두 줄이 있는지 확인한다.

   ```sh
   curl -fSL --connect-timeout 5 --max-time 10 'https://www.amsat.org/tle/dailytle.txt' | grep -B 1 -A 1 '^1 25544'
   ```

2. `ISS TLE 갱신 성공` 로그에서 공급원과 측정 시각을 확인한다. 예시 API에서 `nextPassTime`과 `nextPassDate`가 채워지는지, 화면의 방향과 시각이 일치하는지 확인한다.
3. 컨테이너 재생성 후에는 `ISS TLE 디스크 캐시 복원 완료` 로그를 확인한다. 복원에 실패했다면 볼륨 연결, 파일 접근 권한, TLE 기준 시각을 순서대로 점검한다.
