# 08. 데이터베이스 설계

[핵심 도메인](./04_core-domains.md)의 주요 관계와 조회 경로를 [JPA 엔티티](../src/main/java/com/byeolnight/entity)와 [마이그레이션 SQL](../db/migration)을 기준으로 정리했다. 그림의 선은 엔티티 연관관계다. 실제 MySQL의 외래 키와 인덱스는 환경별로 확인해야 한다.

## 게시글과 댓글

```mermaid
erDiagram
    user |o..o{ posts : writer_id
    posts |o..o{ comments : post_id
    user ||..o{ comments : writer_id
    comments |o..o{ comments : parent_id
    posts |o..o{ file : post_id
    posts ||..o{ post_likes : post_id
    user |o..o{ post_likes : user_id
    posts |o..o{ post_reports : post_id
    user |o..o{ post_reports : user_id
    comments ||..o{ comment_likes : comment_id
    user ||..o{ comment_likes : user_id
    comments |o..o{ comment_reports : comment_id
    user |o..o{ comment_reports : user_id
    posts ||..o{ post_blind_logs : post_id
```

- [Post](../src/main/java/com/byeolnight/entity/post/Post.java)는 `writer_id`로 작성자를 참조하지만 `NO_CONSTRAINT`를 지정한다. 회원 삭제 시 게시글을 함께 삭제하는 외래 키는 이 매핑에서 생성하지 않는다.
- 댓글은 `parent_id`로 상위 댓글을 가리킨다. 첨부 파일은 게시글 작성 전에 업로드할 수 있어 `file.post_id`가 비어 있을 수 있다.
- `posts.category`는 `NEWS`, `DISCUSSION`, `IMAGE`, `REVIEW`, `FREE`, `NOTICE`, `SUGGESTION`, `STARLIGHT_CINEMA` 중 하나를 문자열로 저장한다. 토론 주제는 `discussion_topic`으로 표시하고 의견글은 `origin_topic_id`에 원글 ID를 저장한다.
- 삭제 여부와 공개 제한은 별개다. 게시글은 `is_deleted`, 댓글은 `deleted`로 삭제를 표시한다. 게시글의 `blinded`는 공개 제한 여부를, `blind_type`은 관리자 조치(`ADMIN_BLIND`), 신고(`REPORT_BLIND`), 검수 대기(`PENDING_REVIEW`) 중 그 사유를 나타낸다.

### 기존 게시글 마이그레이션

| SQL | 변경 범위 |
| --- | --- |
| [검수 상태 확장](../db/migration/20260928_expand_posts_blind_type.sql) | 기존 MySQL ENUM에 없는 검수 상태도 저장할 수 있도록 `posts.blind_type`을 `VARCHAR(32) NULL`로 변경한다. |
| [뉴스·별빛시네마 공개](../db/migration/20261001_publish_collected_content.sql) | 삭제되지 않은 `NEWS`, `STARLIGHT_CINEMA` 중 검수 대기 게시글만 공개한다. |
| [토론 주제 공개](../db/migration/20261002_publish_discussion_topics.sql) | 삭제되지 않은 검수 대기 `DISCUSSION` 중 `discussion_topic = 1`인 주제글만 공개한다. |

## 회원과 활동 기록

```mermaid
erDiagram
    user ||..o{ daily_attendance : user_id
    user ||..o{ point_history : user_id
    user ||..o{ user_icons : user_id
    stella_icons ||..o{ user_icons : stella_icon_id
    user ||..o{ user_certificates : user_id
    user ||..o{ messages : sender_id
    user ||..o{ messages : receiver_id
    user ||..o{ notifications : user_id
    user ||..o{ chat_participations : user_id
    user ||..o{ suggestions : author_id
    user |o..o{ suggestions : admin_id
```

- [쪽지 삭제](../src/main/java/com/byeolnight/service/message/MessageService.java)는 `sender_deleted`와 `receiver_deleted`를 따로 기록한다. 한쪽만 지우면 상대방의 쪽지함에 남고, 양쪽이 모두 지우면 두 번째 삭제 요청에서 해당 행을 즉시 삭제한다.
- 채팅 참여 일수는 회원별로 기록한다. [채팅 메시지](../src/main/java/com/byeolnight/entity/chat/ChatMessage.java)는 방과 발신자를 문자열 `room_id`, `sender`로 저장하고, `chat_bans`는 `username`으로 제재 대상을 기록한다.
- 아이콘 소유권은 `user_icons`에서 상품과 회원을 연결한다. 인증서는 `user_certificates`에 `CertificateType` 값을 문자열로 저장한다.

## 중복 방지와 입력 검증

| 테이블 | 복합 유일 제약 | 목적 |
| --- | --- | --- |
| `user` | `(social_provider, social_provider_id)` | 이메일이 바뀌어도 같은 제공자의 동일 계정을 식별 |
| `daily_attendance` | `(user_id, attendance_date)` | 회원별 하루 한 번 출석 |
| `chat_participations` | `(user_id, participation_date)` | 회원별 일일 채팅 참여 기록 하나 유지 |
| `post_likes` | `(user_id, post_id)` | 게시글 중복 좋아요 방지 |
| `comment_likes`, `comment_reports` | 각각 `(comment_id, user_id)` | 같은 댓글에 대한 중복 좋아요와 중복 신고 방지 |
| `user_icons` | `(user_id, stella_icon_id)` | 같은 아이콘 중복 보유 방지 |

[User](../src/main/java/com/byeolnight/entity/user/User.java)에 선언한 유일 제약은 `uk_user_social_identity`다. 이메일과 닉네임에는 단일 열 유일 제약을 선언하지 않는다. 닉네임 길이 2~8자는 `@Size`로 검사하고, 포인트 차감 시 잔액은 `decreasePoints()`에서 확인한다. 게시글 신고 중복은 [PostReportService](../src/main/java/com/byeolnight/service/post/PostReportService.java)가 `existsByUserAndPost()`로 확인한다.

## 조회용 인덱스

아래는 엔티티의 `@Index` 선언 순서다. 삭제 여부나 상태를 먼저 비교하는 조회는 해당 열을 복합 인덱스 앞에 둔다.

| 테이블 | 인덱스 | 열 순서 | 조회 용도 |
| --- | --- | --- | --- |
| `posts` | `idx_post_created_at` | `created_at` | 작성 시각 기준 목록 |
| `posts` | `idx_post_category_created` | `is_deleted, category, created_at` | 카테고리별 최신 글 |
| `posts` | `idx_post_writer_created` | `is_deleted, writer_id, created_at` | 작성자별 글 |
| `posts` | `idx_post_pinned_created` | `pinned, created_at` | 고정 글 |
| `comments` | `idx_comment_post_created` | `deleted, post_id, created_at` | 게시글별 댓글 |
| `comments` | `idx_comment_parent` | `parent_id` | 답글 |
| `comments` | `idx_comment_writer` | `writer_id` | 작성자별 댓글 |
| `chat_messages` | `idx_chat_room_id` | `room_id, id DESC` | 방별 이전 메시지 |
| `chat_messages` | `idx_chat_room_timestamp` | `is_blinded, room_id, timestamp` | 관리자 블라인드 조회 |
| `chat_messages` | `idx_chat_timestamp` | `timestamp` | 시간 범위별 조회 |
| `file` | `idx_file_status_created_at` | `status, createdAt` | 기한이 지난 임시 파일 조회 |

[채팅 조회](../src/main/java/com/byeolnight/repository/chat/ChatMessageRepository.java)는 같은 방에서 `id < beforeId`인 메시지를 ID 역순으로 읽는다. `idx_chat_room_timestamp`는 첫 열이 `is_blinded`여서 방과 ID만으로 찾는 요청에 맞지 않는다. `idx_chat_room_id`는 방을 고정한 뒤 커서 위치부터 읽을 수 있다. 측정 결과는 [성능 최적화](./PERFORMANCE.md)에서 확인한다.

테스트용 MySQL에서 다음 쿼리로 인덱스 이름과 실제 열 순서, 정렬 방향을 대조할 수 있다. 파일의 `createdAt`은 자바 선언명이므로 DB의 열 이름도 함께 확인한다.

```sql
SELECT table_name, index_name, seq_in_index, column_name, collation, non_unique
FROM information_schema.statistics
WHERE table_schema = DATABASE()
  AND table_name IN ('user', 'posts', 'comments', 'chat_messages', 'file')
ORDER BY table_name, index_name, seq_in_index;
```

## 자동 정리 조건

[앱의 기본 시간대](../src/main/java/com/byeolnight/ByeolnightApplication.java)는 서울이다. 아래 시각은 Spring 스케줄러의 일일 실행 예정 시각이며, 정리 조건은 각 작업이 조회하는 대상을 뜻한다.

| 시각 | 대상 | 조건과 처리 |
| --- | --- | --- |
| 08시 | [게시글과 댓글](../src/main/java/com/byeolnight/service/PostCleanupScheduler.java) | 삭제 표시가 있고 `deleted_at`이 30일보다 오래된 글과 댓글을 물리 삭제 대상으로 조회한다. 만료 게시글이 없으면 메서드가 종료되어 댓글 정리도 건너뛴다. |
| 10시 | [잔여 쪽지](../src/main/java/com/byeolnight/repository/MessageRepository.java) | 양쪽 삭제 표시가 모두 남아 있는 행 중 어느 한쪽의 삭제 시각이라도 3년이 지난 경우만 조회한다. |
| 10시 | [탈퇴·차단 계정](../src/main/java/com/byeolnight/service/user/WithdrawnUserCleanupService.java) | `withdrawn_at`이 2년보다 오래된 `WITHDRAWN`, `BANNED` 계정을 삭제 대상으로 조회한다. |
| 12시 | 탈퇴 계정 | 탈퇴 후 30일이 지난 `WITHDRAWN` 계정의 이메일과 닉네임을 마스킹한다. |
| 18시 | [임시 이미지](../src/main/java/com/byeolnight/service/file/OrphanImageCleanupService.java) | 생성 후 7일이 지난 `PENDING` 파일은 S3 객체 삭제에 성공한 뒤 DB 행을 삭제한다. |

알림, 로그인 로그, 삭제 로그, 채팅 메시지에는 앱 스케줄러에서 정한 일괄 삭제·보관 기한이 없다.

[잔여 쪽지 정리](../src/main/java/com/byeolnight/service/message/MessageCleanupService.java)는 삭제 로그의 실행자 ID로 `null`을 전달한다. [DeleteLog.deletedBy](../src/main/java/com/byeolnight/entity/log/DeleteLog.java)의 `nullable = false` 제약 때문에 이 정기 작업은 실패할 수 있다.
