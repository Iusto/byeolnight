# 14. 비밀번호 재설정 중 로그인 화면으로 이동하던 문제

비밀번호를 입력하던 중 인증 토큰 갱신이 실패하면 로그인 화면으로 이동해 입력을 이어갈 수 없었다. 공통 Axios 인터셉터가 현재 페이지 주소를 공개 페이지 목록과 비교하고 `window.location.href`를 직접 바꾸던 탓이다. 새 화면이 생길 때마다 인터셉터도 그 화면의 접근 조건을 알아야 했다.

현재는 [Axios 인터셉터](../byeolnight-frontend/src/lib/axios.ts)가 인증 오류를 호출자에게 돌려준다. 비밀번호 재설정 링크가 만료된 경우와 로그인 세션이 만료된 경우에 필요한 안내가 다르므로, 오류를 보여 줄지 다른 화면으로 이동할지는 각 화면이 정한다.

## 401 응답 처리 순서

1. HTTP 상태가 `401`이고 원래 요청에 `_retry` 표시가 없을 때만 토큰 갱신을 검토한다.
2. 요청 URL에 `/auth/me`, `/auth/login`, `/auth/signup`, `/auth/password/`, `/auth/account/recover`, `/public/` 중 하나가 포함되면 오류를 그대로 반환한다. 예를 들어 [AuthContext](../byeolnight-frontend/src/contexts/AuthContext.tsx)는 `/auth/me` 조회가 실패하면 사용자 상태를 비운다.
3. 갱신이 필요한 첫 요청에 `_retry`를 표시한다. 공통 인터셉터를 거치지 않는 `axios.post`로 `/auth/token/refresh`를 호출해 갱신 요청 자체가 다시 갱신을 시도하는 일을 막는다. 갱신 중 들어온 다른 대상 요청은 `failedQueue`에서 기다린다.
4. 갱신에 성공하면 브라우저에 저장된 새 쿠키로 요청들을 다시 보낸다. 실패하면 첫 요청에는 원래 401 오류를, 대기한 요청에는 갱신 오류를 반환한다. 대기한 요청에는 `_retry`를 붙이지 않으므로 재전송 후 다시 401을 받으면 새 갱신을 시작할 수 있다.

서버 장애는 별도로 처리한다. 응답 없는 `ERR_NETWORK`나 HTTP 502~504가 발생하면 [서버 상태 확인](../byeolnight-frontend/src/utils/healthCheck.ts)도 실패한 경우에만 점검 화면으로 이동한다. Vite 개발 서버에서는 이 동작이 기본적으로 꺼져 있다.

## 화면별 처리

| [화면 경로](../byeolnight-frontend/src/App.tsx) | 실패 또는 취소 | 성공 |
| --- | --- | --- |
| [비밀번호 재설정](../byeolnight-frontend/src/pages/PasswordReset.tsx) `/password-reset` | 링크 토큰 검증에 실패하면 메일 요청 단계에 오류를 표시한다. 새 비밀번호 제출에 실패하면 재설정 화면에 오류를 표시한다. | 변경 완료 안내 후 `/login`으로 이동한다. |
| [일반 로그인](../byeolnight-frontend/src/pages/Login.tsx) `/login` | `ACCOUNT_RECOVERY_REQUIRED` 응답의 티켓으로 복구 모달을 연다. 복구 실패 시 알림을 띄우고, 취소하면 모달을 닫는다. | 복구 후 사용자 정보를 다시 조회하고 홈으로 이동한다. |
| [소셜 계정 복구](../byeolnight-frontend/src/pages/OAuthRecover.tsx) `/oauth/recover` | URL에 티켓이 없거나 사용자가 취소하면 `/login`으로 이동한다. 복구 요청이 실패하면 같은 화면에 오류를 표시한다. | 복구 후 사용자 정보를 다시 조회하고 홈으로 이동한다. |

일반 로그인과 소셜 로그인 모두 사용자가 복구를 선택하면 `POST /auth/account/recover`의 본문에 `ticket`을 보낸다. [복구 티켓 발급과 검증](./10_social-account-recovery.md)에서 서버 처리를 확인할 수 있다.

## 로컬 회귀 확인

[로컬 실행 환경](./07_deployment.md)에서 테스트용 응답을 준비하고 브라우저 개발자 도구의 Network 탭에서 요청 순서와 화면 이동을 함께 확인한다.

- `/password-reset?token=test`에서 `validate-token`은 성공, `reset-confirm`은 401로 응답하게 한다. 비밀번호를 제출한 뒤 갱신 요청 없이 오류가 표시되고 URL이 유지되는지 확인한다. 성공 응답에서는 로그인 화면으로 이동해야 한다.
- `/oauth/recover?ticket=test`에서 복구 요청에 401을 반환한다. 토큰 갱신 없이 오류가 표시되는지 확인한다. 티켓 없이 `/oauth/recover`를 열면 로그인 화면으로 이동해야 한다.
- 두 회원 요청이 401을 받도록 하고 첫 갱신 응답을 지연시킨다. 갱신을 기다리는 동안 `/auth/token/refresh` 호출이 한 건인지 확인한다. 갱신에 성공하면 두 요청이 다시 전송되고, 실패하면 두 호출자 모두 오류를 받아야 한다.
