# 17. 천문대 지도 자동 갱신

[천문대 지도](https://byeolnight.com/observatories)는 매월 세 기관의 목록을 대조한다. 운영기관의 관람 안내와 위치 정보가 일치하면 시설을 등록하거나 수정한다. 판정 근거가 부족하면 기존 공개 상태를 유지하고 보고서에 사유를 남긴다.

[설치·예약·수동 실행과 보고서 확인](./07_deployment.md#천문대-목록-월간-점검) · [공개 JSON](https://byeolnight.com/api/public/observatories) · [자동화 소스](../ops/observatories/)

## 한 번의 실행에서 일어나는 일

Lightsail의 cron이 [`audit.py`](../ops/observatories/audit.py)의 `run_audit()`를 호출한다. Python 표준 라이브러리로 HTML을 읽고 규칙에 따라 판정한다. 매월 작업할 때 GitHub 토큰, 외부 AI 서비스, 별도 DB 연결이 필요 없다.

```mermaid
flowchart TD
    A["audit.py · 직전 기록 읽기"] --> B["sources.py · 목록 수집"]
    B --> C{"세 출처 모두 정상인가?"}
    C -->|예| D["reconcile.py · 시설 대조"]
    D --> E["catalog_check.py<br/>관람 근거 확인"]
    E --> F["시설별 반영 여부 결정"]
    C -->|아니요| G["전체 변경 보류"]
    F --> H["audit.py · 결과 저장"]
    G --> H
    H --> I["비공개 기록<br/>state.json · report.md"]
    H --> J["공개 목록<br/>observatories.json"]
    J --> K["Nginx → React 지도"]
```

## 1. 출처별로 시설을 식별하는 방법

[`sources.py`](../ops/observatories/sources.py)의 `collect()`는 출처별 `robots.txt`를 확인하고 `urllib.request`로 목록을 요청한다. `HTMLParser`와 `ElementTree`로 표와 링크를 읽어 시설 ID별로 이름·지역·주소·URL을 저장한다.

| 출처와 함수 | 식별자 | 추출 및 검증 방법 |
|---|---|---|
| [한국천문연구원](https://astro.kasi.re.kr/learning/pageView/6388) · `parse_kasi()` | `지역/시설명` | 지역별 목록과 표기 건수를 대조한다. 필수 지역이 빠지면 수집을 중단한다. 이름을 바꾸면 ID도 달라진다. |
| [한국천문우주과학관협회](https://kasma.kr/bbs/board.php?bo_table=brd5_2) · `parse_kasma()` | 게시글 번호 `wr_id` | 회원 표에서 기관명·지역·홈페이지를 읽는다. 요청한 페이지와 응답의 현재 페이지가 같은지 확인한다. |
| [전국과학관길라잡이](https://smart.science.go.kr/scienceMuseum/subject/list.action?code=1&museum_med_cd=470) · `parse_science()` | `MU`로 시작하는 시설 ID | 천문·지질 목록의 `fnMuseumView`와 `mapPopup`에서 ID와 이름을 대조한다. 지도 버튼의 주소, 경도, 위도를 추출한다. |

목록 페이지는 최대 50쪽까지 순회한다. 중복 ID나 페이지 누락 등 구조 이상이 있으면 해당 출처를 실패로 처리한다. 좌표가 없거나 허용 범위(위도 32~39.5, 경도 124~132.1)를 벗어나면 그 행은 좌표 없이 남긴다. 범위 검사는 핀이 실제 건물과 일치한다는 보증까지 제공하지 않는다.

예를 들어 **노원천문우주과학관**은 세 기관에서 서로 다른 이름과 번호로 관리한다. [초기 목록](../byeolnight-frontend/src/data/observatories.json)의 `nowon-cosmos`는 [`source-links.json`](../ops/observatories/source-links.json)에서 아래 세 항목에 연결된다.

```json
{
  "nowon-cosmos": {
    "kasi": "서울/노원우주학교",
    "kasma": "28",
    "science": "MU0000000044"
  }
}
```

이렇게 검토한 ID를 저장해 두면 서로 다른 이름으로 실린 기존 시설도 추적할 수 있다. 신규 후보는 이름에서 공백과 대소문자 차이를 없애고 지역 약칭을 통일해 대조한다. 옛 이름과 새 이름이 크게 다르면 같은 시설인지 사람이 확인해야 한다.

## 2. 관람 안내에서 근거를 찾는 방법

[`catalog_check.py`](../ops/observatories/catalog_check.py)의 `official_status()`는 지정된 HTTPS 안내 페이지의 제목(`title`, `h1`~`h3`)에서 시설명을, 본문에서 도로명과 건물번호를 찾는다. 이 두 조건을 통과해야 운영이나 폐관을 판정할 수 있다.

| 반환값 | 필요한 근거 | 예시 |
|---|---|---|
| `open` | ‘망원경’ 앞뒤 240자 안에 관측 활동, 개인·일반·가족 참여 대상, 예약·발권·회차 등 운영 정보가 함께 있어야 한다. | “개인과 가족은 일반 관람을 예약해 망원경으로 천체를 관측할 수 있습니다.” |
| `closed` | 시설명을 특정한 영구 폐관 제목과 본문의 확정 표현, 최근 90일 이내의 명확한 게시일이 필요하다. 미래 날짜나 예정·취소·철회 표현이 있으면 보류한다. | “○○천문대 영구 폐관 안내”와 “영구 폐관합니다”가 모두 있는 공지 |
| `unknown` | 접속 실패, 정보 불일치, 임시 휴관, 단체 전용, 관측 종료, 전시 전용 등으로 판단할 수 없다. | “망원경을 전시하며 천체 관측 프로그램은 운영하지 않습니다.” |

- 새로 수집한 관람 링크는 `*.go.kr` 주소를 HTTPS로 확인한다. 사람이 등록해 둔 기존 관람 링크는 민간 시설도 HTTPS이면 판정할 수 있다.
- 관측 문구 근처에 날짜가 있으면 일회성 행사일 수 있어 그 구간을 건너뛴다. 게시일이 90일보다 오래됐거나 미래로 확인된 페이지는 `open` 판정을 보류한다.
- 안내 페이지는 응답당 2MiB까지 읽고, 본문이 64,000자를 넘으면 자동 판정을 보류한다. 기존 시설 확인에는 최대 세 개의 작업 스레드를 사용한다.
- `check_catalog()`는 공개 시설의 링크 오류, 휴관 관련 제목, 확인일로부터 180일 경과 등을 별도로 보고한다. HTTP 200 응답만으로 확인일을 갱신하지 않는다.
- 별도 공지 게시판을 전부 따라가거나 이미지 속 글자와 브라우저에서만 생성되는 내용을 읽는 기능은 없다. 따라서 실제 운영 상태가 바뀌어도 등록된 안내 페이지에 근거가 없으면 자동 반영되지 않을 수 있다.

## 3. 지도에 반영할 변경을 결정하는 방법

[`reconcile.py`](../ops/observatories/reconcile.py)는 기존 시설과 숨긴 시설을 먼저 검사하고 매월 미등록 후보도 다시 검토한다. `duplicate()`는 이름이나 주소가 같거나, 위도 차이와 경도 차이가 **모두 0.001도 미만**이면 중복 가능성이 있다고 보고 보류한다.

기존 시설은 연결된 원본 ID가 하나라도 빠지거나 기존 안내가 `closed`이면 명칭·위치·링크 수정을 보류한다. 예를 들어 노원천문우주과학관의 두 출처가 일치해도 세 번째 출처의 ID가 사라지면 검토가 필요하다. 최초로 수정 조건을 검사할 때는 출처 자료를 `baseline`에 저장하고, 이후 이 기준과 달라진 항목을 검토한다.

| 처리 | 함수 | 반영 조건 |
|---|---|---|
| 신규 등록 | `review_new()` | 전국과학관길라잡이에 이름이 유일하고 도로명주소와 유효한 좌표가 있어야 한다. 다른 한 출처 이상에서 이름·지역이 일치하고, 기존 시설과 중복되지 않으며, 공공기관 안내에서 `open`을 확인해야 한다. |
| 명칭·위치 수정 | `propose_change()` | 전국과학관길라잡이 자료가 바뀌면 두 출처 이상에서 이름·지역을 대조하고 새 정보에 맞는 안내에서 `open`을 확인한다. 주소만 바뀌고 좌표가 그대로이거나, 시도가 바뀌거나, 한 축이라도 0.05도를 초과해 이동하면 보류한다. |
| 관람 링크 수정 | `propose_change()` | 출처에 실린 URL이 바뀌고 시설명이 일치해야 한다. 새 공공기관 링크에서 해당 시설과 주소에 대한 `open` 근거를 확인한다. |
| 자동 숨김 | `review_existing()` | 두 달 연속 `closed`이고, 두 달 모두 누락된 출처가 하나 이상 같아야 한다. `hidden`을 설정해 공개 목록에서만 뺀다. |
| 자동 복원 | `review_existing()` | 연결된 모든 원본 ID가 다시 나타나고, 기존 안내가 `open`이며, 다른 시설과 중복되지 않아야 한다. |

**폐관 판정 예시**

| 점검 시점 | 운영 안내와 출처 상태 | 결과 |
|---|---|---|
| 1월 | 영구 폐관 확인, 협회 목록에서 누락 | 공개를 유지하고 `closedMonth`와 `closedMissing`을 저장한다. |
| 1월 재실행 | 같은 결과 | 같은 달의 기록으로 유지한다. |
| 2월 | 영구 폐관 재확인, 협회 목록에서 계속 누락 | 지도에서 숨긴다. 협회에는 돌아오고 연구원에서만 누락됐다면 보류한다. |
| 이후 | 운영 확인, 모든 연결 목록에 복귀, 중복 없음 | 기존 ID로 다시 공개한다. |

## 4. 공개 데이터와 점검 이력

[`audit.py`](../ops/observatories/audit.py)는 `audit.lock`으로 동시 실행을 막고 마지막 `state.json`을 읽는다. 어느 한 출처의 **기존 ID 누락률이 25%를 넘으면** 대규모 폐관으로 오인하지 않도록 수집 실패로 처리한다. 세 출처 중 한 곳이라도 실패하면 그 회차의 자동 변경을 보류한다. 성공한 출처의 수집 기록은 갱신하고 실패한 출처는 마지막 정상 기록을 유지한다.

| 저장 위치 | 용도 |
|---|---|
| `/opt/byeolnight-observatory/observatories.json` | 배포 때 설치한 초기 목록. 운영 중에 생긴 변경을 확인하려면 아래 공개 파일을 본다. |
| `/var/lib/byeolnight-observatory/runs/<실행 ID>/state.json` | 출처별 마지막 수집 기록과 시설별 판정 이력. `sources`는 직전 수집과의 차이를 찾고 `managed`의 `baseline`은 아직 승인하지 않은 변경을 다음 달에도 검토하는 데 쓴다. |
| 같은 실행 폴더의 `report.md` | 출처별 증감, 변경 보류 사유, 자동 처리 결과와 관람 안내 재검토 항목. 최근 36회분을 보관한다. |
| `/var/lib/byeolnight-observatory/public/observatories.json` | 숨긴 시설과 내부 판정 이력을 제외한 공개 배열. 임시 파일에 끝까지 쓴 후 기존 파일을 교체한다. |

실행 기록을 먼저 저장하고 공개 파일은 별도로 교체한다. 공개 파일 교체가 실패하면 보고서와 실제 지도 내용이 다를 수 있다. 이때 [배포 절차](./07_deployment.md#천문대-목록-월간-점검)의 `--publish-only`는 외부 수집 없이 마지막 판정과 초기 목록을 합쳐 다시 발행한다. `load_catalog()`는 초기 시설 정보와 출처 ID의 SHA-256 값을 비교한다. 방문 메모나 확인일만 편집하면 자동 수정과 숨김 상태가 유지된다.

[Docker Compose](../docker-compose.yml)는 공개 디렉터리만 Nginx에 읽기 전용으로 연결한다. [Nginx](../nginx/default.conf)는 `GET /api/public/observatories`에 JSON 배열을 직접 제공한다. 월간 점검 결과는 앱을 재배포하지 않아도 다음 조회부터 반영된다.

[프런트엔드 검증 코드](../byeolnight-frontend/src/utils/observatoryCatalog.ts)는 응답을 5초까지 기다리고, 1MiB 이내의 1~500개 시설을 검사한다. 중복 ID나 잘못된 좌표 등 한 행이라도 문제가 있으면 전체 응답을 거부한다. [지도 조회 훅](../byeolnight-frontend/src/hooks/useObservatoryCatalog.ts)은 실패 시 마지막 정상 목록을 사용하고 저장본도 없으면 앱에 포함된 초기 목록을 보여 준다. 이 경우 최근 변경이 빠질 수 있어 [화면](../byeolnight-frontend/src/pages/Observatories.tsx)에 대체 목록임을 표시한다.

## 5. 자동화가 다루는 범위

[최초 확대 시점의 자료](https://github.com/Iusto/byeolnight/pull/195)를 기준으로 14개 시도 54곳을 검토해 수록했다. 이 수치는 이후 자동 발행되는 목록과 다를 수 있다.

- **좌표와 이름 변경**을 자동 대조할 수 있는 전국과학관길라잡이 ID가 연결된 시설은 25곳이다. 나머지 29곳은 이 경로로 이름과 위치를 고칠 수 없다. 25곳도 교차 확인과 관람 근거가 필요하다.
- **관람 안내**가 HTTP로 등록된 천문인마을과 송암스페이스센터는 해당 링크로 `open`이나 `closed`를 확정할 수 없다. 신규 시설에 민간 도메인 안내만 있거나 공공 목록에 좌표가 없으면 수동 검토가 필요하다.
- **예약·연령 등 방문 조건**은 초기 목록의 `visitNotes`를 사용한다. 자동 점검은 이 문구를 작성하거나 수정하지 않는다. `autoVerified`가 참이면 화면에서 `verifiedAt`을 자동 점검일로 구분한다.

저장소 루트에서 다음 명령으로 초기 목록의 규모와 출처 연결 수를 확인할 수 있다. 아래 셸 예시는 Linux 기준이다.

```sh
python3 - <<'PY'
import json
from pathlib import Path

def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

sites = read("byeolnight-frontend/src/data/observatories.json")
links = read("ops/observatories/source-links.json")
assert {s["id"] for s in sites} == set(links)
print("초기 시설", len(sites))
print("전국과학관길라잡이 ID 보유", sum("science" in r for r in links.values()))
print("HTTP 관람 링크", sum(s["visitUrl"].startswith("http:") for s in sites))
PY
```

## 6. 테스트와 재현

저장소 루트에서 실행한다. Python 테스트는 예제 HTML, 임시 디렉터리와 모의 응답으로 판정과 파일 저장을 확인한다. 운영 서버에 접속하거나 공개 지도를 바꾸지 않는다. 아래 명령은 천문대 관련 Python 테스트 38건과 프론트엔드 테스트 4건을 실행한다.

```sh
python3 -B -m unittest discover -s ops/observatories
cd byeolnight-frontend
pnpm install --frozen-lockfile --strict-peer-dependencies
node --test test/observatoryCatalog.test.mjs
```

| 테스트 파일 | 확인하는 동작 |
|---|---|
| [test_sources.py](../ops/observatories/test_sources.py) | 지역 누락, 잘못된 페이지, 중복 ID, 좌표 순서와 누락 |
| [test_catalog_check.py](../ops/observatories/test_catalog_check.py) | 관측 중단·전시 전용 문구 오판, 오래된 폐관 공지, 주소 불일치, 연결 오류 |
| [test_reconcile.py](../ops/observatories/test_reconcile.py) | 월별 등록·수정·숨김·복원, 출처 교대 누락, 중복, 재배포와 파일 교체 실패 |
| [test_audit.py](../ops/observatories/test_audit.py) | 실행 잠금, 원본 일부 실패, 기준본 손상, 이력 보존 |
| [observatoryCatalog.test.mjs](../byeolnight-frontend/test/observatoryCatalog.test.mjs) | 응답 전체 검증, 정상 캐시 보호, 요청 시간 초과 |

[CI](../.github/workflows/ci.yml)에서도 Python과 프런트엔드 테스트를 실행한다. 실제 기관의 HTML 개편이나 해외 서버에서만 발생하는 접속 오류는 [최근 점검 보고서](./07_deployment.md#점검과-보고서-확인)에서 확인한다.
