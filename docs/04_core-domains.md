# 04. 핵심 도메인별 구조

화면에서 쓰는 용어와 서버가 실제로 적용하는 규칙을 함께 정리했다. 테이블 관계는 [데이터베이스 설계](./08_database-design.md), 계층별 책임은 [애플리케이션 구조](./03_architecture.md)에서 확인할 수 있다.

## 회원과 인증

- **일반 회원가입** 시 [RegistrationController](../src/main/java/com/byeolnight/controller/auth/RegistrationController.java)가 이메일 인증을 마쳤는지 확인한다. 소셜 로그인에서 탈퇴 계정을 다시 쓰는 과정은 [소셜 계정 복구](./10_social-account-recovery.md)에 정리했다.
- **닉네임**을 다시 바꾸려면 [마지막 변경일로부터 6개월](../src/main/java/com/byeolnight/service/user/UserProfileService.java)이 지나야 한다.
- **토큰 갱신** 시 [AuthController](../src/main/java/com/byeolnight/controller/auth/AuthController.java)가 갱신 토큰의 유효성을 확인하고 [TokenService](../src/main/java/com/byeolnight/service/auth/TokenService.java)를 통해 Redis에 저장된 값과 대조한다. 성공하면 접근 토큰과 갱신 토큰을 새로 발급한다. 교체 전 토큰을 다시 제출하면 저장된 값과 달라 갱신이 거절된다.

**계정 잠금 기준과 안내 문구가 다르다.** [UserSecurityService](../src/main/java/com/byeolnight/service/user/UserSecurityService.java)가 호출하는 [User.loginFail()](../src/main/java/com/byeolnight/entity/user/User.java)은 로그인에 5회 실패하면 회원(`User`)의 계정을 잠근다. [AuthService](../src/main/java/com/byeolnight/service/auth/AuthService.java)의 경고 문구는 10회를 기준으로 남은 횟수를 안내한다. 잠금 해제는 [비밀번호 재설정](../src/main/java/com/byeolnight/service/auth/PasswordResetService.java)과 [관리자 처리](../src/main/java/com/byeolnight/service/user/UserAdminService.java) 경로에서 확인할 수 있다.

## 게시글, 댓글과 신고

**공개 인기글**(`GET /api/public/posts/hot`)은 [최근 30일 동안 작성된 게시글 중 추천 5개 이상](../src/main/java/com/byeolnight/service/post/PostQueryService.java)인 글이다. [조회 쿼리](../src/main/java/com/byeolnight/repository/post/PostRepositoryCustomImpl.java)는 삭제되거나 숨겨진 글과 작성자가 없는 글을 제외한다. 추천 수가 많은 순으로 정렬하고 동점이면 최신 글을 먼저 보여 준다. 댓글 수는 선정에 쓰지 않는다.

| 용어 | 처리 기준 |
| --- | --- |
| 신고 누적 | 같은 회원은 같은 [게시글](../src/main/java/com/byeolnight/service/post/PostReportService.java)이나 [댓글](../src/main/java/com/byeolnight/service/comment/CommentReportService.java)을 한 번만 신고할 수 있다. 각 대상의 신고 수가 5건에 이르면 자동으로 숨긴다. |
| 블라인드 | [Post](../src/main/java/com/byeolnight/entity/post/Post.java)는 신고 누적에 따른 숨김과 [관리자의 직접 숨김](../src/main/java/com/byeolnight/service/post/PostAdminService.java)을 구분한다. 숨김 해제와 삭제 복구도 별개로 처리한다. |
| 작성자 삭제 | [PostService.deletePost()](../src/main/java/com/byeolnight/service/post/PostService.java)는 작성자를 확인하고 삭제 이력(`DeleteLog`)을 남긴다. 게시글은 삭제 상태로 표시하지만 첨부 파일은 S3와 DB에서 삭제한다. |

## 포인트, 상점과 인증서

[PointService](../src/main/java/com/byeolnight/service/user/PointService.java)가 포인트 변동 이력(`PointHistory`)과 회원 잔액을 갱신한다. 일일 적립 한도를 채워도 게시글 작성이나 추천은 계속할 수 있다.

| 활동 | 지급 기준 |
| --- | --- |
| [출석 체크](../src/main/java/com/byeolnight/controller/user/PointController.java) | `POST /api/member/points/attendance`로 [하루 한 번](../src/main/java/com/byeolnight/entity/user/DailyAttendance.java) 출석을 기록하면 10P |
| 게시글·[댓글](../src/main/java/com/byeolnight/service/comment/CommentService.java) 작성 | 게시글은 건당 20P로 하루 5회, 댓글은 건당 5P로 하루 20회까지 |
| [게시글 추천](../src/main/java/com/byeolnight/service/post/PostLikeService.java) | 추천자는 건당 1P로 하루 10회까지, 작성자는 추천을 받을 때마다 2P |
| [게시글 신고](../src/main/java/com/byeolnight/service/admin/AdminReportPostService.java)·[댓글 신고](../src/main/java/com/byeolnight/service/comment/CommentReportService.java) | 관리자가 같은 대상의 미검토 신고를 일괄 승인하면 각 신고자에게 10P를 지급한다. 허위 신고로 반려하면 신고자별로 10P 차감을 시도한다. |

[상점](../src/main/java/com/byeolnight/service/shop/StellaShopService.java)은 판매 아이콘(`StellaIcon`)의 가격만큼 포인트를 차감하고 회원의 보유 내역(`UserIcon`)을 만든다. 구매와 장착은 별도 작업이다. [인증서](../src/main/java/com/byeolnight/service/certificate/CertificateService.java)는 활동 조건을 충족하면 발급하며, 회원은 보유한 인증서(`UserCertificate`) 중 대표 인증서를 선택할 수 있다.

## 쪽지, 알림과 채팅

- **쪽지**(`Message`)는 [보낸 사람과 받은 사람의 삭제 상태](../src/main/java/com/byeolnight/service/message/MessageService.java)를 따로 관리한다. 한쪽이 삭제해도 상대방 쪽지함에 남고 양쪽이 삭제하면 즉시 지운다. [정리 작업](../src/main/java/com/byeolnight/service/message/MessageCleanupService.java)은 양쪽 모두 삭제 표시가 남아 있고 [한쪽이 삭제한 지 3년이 넘은 기록](../src/main/java/com/byeolnight/repository/MessageRepository.java)을 처리한다.
- **알림**(`Notification`)은 [NotificationService](../src/main/java/com/byeolnight/service/notification/NotificationService.java)가 DB에 저장하고 [알림 메뉴](../byeolnight-frontend/src/components/notification/NotificationDropdown.tsx)가 목록과 미확인 건수를 조회한다. 현재 `sendRealTimeNotification()`은 로그만 남긴다.
- **공개 채팅**(`ChatMessage`)은 [WebSocket 핸들러](../src/main/java/com/byeolnight/config/ChatWebSocketHandler.java)가 발신자의 로그인과 채팅 금지 여부를 확인한다. [ChatService](../src/main/java/com/byeolnight/service/chat/ChatService.java)는 이전 대화를 조회할 때 [메시지 ID를 커서로 사용](./16_chat-cursor-pagination.md)한다.

## 우주 콘텐츠와 운영

- [뉴스](../src/main/java/com/byeolnight/service/crawler/SpaceNewsPersistenceService.java)와 [영상](../src/main/java/com/byeolnight/service/cinema/CinemaPersistenceService.java)은 각각 `News`와 `Cinema`에 수집 정보를 저장하고 게시판에 표시할 `Post`도 만든다.
- [천문대 안내](./17_observatory-automation.md)는 별도 점검 스크립트가 공개 목록을 관리한다. 데이터 출처와 자동 반영 조건은 해당 문서에서 다룬다.
- [건의사항](../src/main/java/com/byeolnight/service/suggestion/SuggestionService.java)(`Suggestion`)은 공개 여부와 처리 상태, 관리자 답변을 관리한다. 비공개 건의의 상세 내용은 작성자와 관리자만 볼 수 있다.

[다음 문서 · 05. 기술 스택과 선택 이유](./05_tech-stack.md)
