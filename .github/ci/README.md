# CI 의존성 검사

PR에서는 병합 예정 코드와 대상 브랜치의 기준 커밋을 비교한다. `main`과 `develop` 푸시에서는 푸시 직전 커밋과 비교한다. 비교 대상이 없는 브랜치 최초 생성 시에는 전체 결과만 남긴다.

- 백엔드와 Config Server는 Gradle이 해석한 런타임 모듈과 나머지 빌드·테스트 모듈을 나눠 임시 목록에 기록한다. 빌드 플러그인과 어노테이션 프로세서도 포함한다.
- 프론트엔드에서는 배포에 사용하는 `pnpm-lock.yaml`과 보조 `package-lock.json`을 각각 검사한다. 두 파일의 건수에는 같은 패키지가 중복될 수 있다.
- [OSV-Scanner](https://google.github.io/osv-scanner/usage/scan-source)로 공개 권고를 조회한다. 외부 조회에 패키지 이름과 버전을 사용한다. 실제 악용 여부, 컨테이너 전체와 실행 중인 서버는 이 검사 범위에 포함되지 않는다.

## 판정 및 결과 확인

동일한 영역과 패키지에 새로 추가된 OSV 권고 ID 중 CVSS가 7.0 이상이거나 권고 등급이 HIGH 또는 CRITICAL이면 검사에 실패한다. Gradle 빌드 의존성이 런타임에 새로 포함되거나 npm 잠금 파일에서 개발 전용 의존성이 프로덕션으로 옮겨진 경우도 검출한다. OSV-Scanner 2.8.0은 pnpm 잠금 파일에 개발 그룹 정보를 제공하지 않아 pnpm은 파일 전체를 한 영역으로 비교한다.

같은 영역에서 양쪽 커밋에 모두 존재하는 권고는 버전이 달라져도 보고만 한다. 새로 공개되어 양쪽에 함께 검출된 권고는 전체 결과에서 확인한다. 목록이 비었거나 스캐너가 오류로 종료되면 검사를 실패 처리한다.

GitHub Actions 실행 요약에서 영역별 건수를 확인할 수 있다. `sca-report` 아티팩트는 14일 동안 대상 버전의 모든 의존성과 권고(`inventory.json`), 새로 차단된 항목(`new-high.json`)을 보관한다. 권고 ID는 [OSV](https://osv.dev/)에서 조회한다.

## 로컬 재실행

JDK 21과 Python 3.10 이상을 준비하고 [OSV-Scanner 2.8.0](https://github.com/google/osv-scanner/releases/tag/v2.8.0)의 플랫폼별 해시를 확인한다. 두 체크아웃의 Gradle 스크립트가 실행되므로 신뢰하는 코드만 로컬에서 검사한다. CI는 쓰기 권한과 배포 비밀이 없는 별도 러너에서 검사한다.

```sh
python3 -B -m unittest discover -s .github/ci
python3 -I .github/ci/sca.py --scanner "$(command -v osv-scanner)" \
  --candidate . --base ../byeolnight-base --reports build/sca-report
```

`--base`를 생략하면 전체 목록만 검사한다. 스캐너를 교체할 때는 CI의 배포 버전과 Linux amd64 SHA-256을 함께 갱신한다.

## 업데이트 관리

[Dependabot](../dependabot.yml)은 정기 버전 업데이트를 매주 `develop`으로 제안한다. 별도의 보안 업데이트는 [GitHub 기본 브랜치 정책](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#target-branch)을 따른다. 저장소 설정에서 보안 업데이트와 필수 상태 검사를 별도로 관리한다. Actions 업데이트 시 [공식 저장소의 전체 커밋 SHA](https://docs.github.com/en/actions/reference/security/secure-use)를 확인한다.
