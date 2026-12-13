# 03. 애플리케이션 구조

[백엔드 소스](../src/main/java/com/byeolnight)는 `controller`, `service`, `entity`, `repository` 등 역할별로 나뉜다. 각 계층에서 게시글은 `post`, 회원은 `user`처럼 같은 업무 용어를 쓴다. 예를 들어 게시글 추천 요청은 `controller/post`에서 받고 추천 보상은 `service/user`에서 계산한다.

## 게시글 추천 한 건이 처리되는 과정

1. [MemberPostController](../src/main/java/com/byeolnight/controller/post/MemberPostController.java)가 `POST /api/member/posts/{postId}/like` 요청에서 로그인 회원과 게시글의 ID를 꺼낸다.
2. [PostLikeService.likePost()](../src/main/java/com/byeolnight/service/post/PostLikeService.java)가 두 ID로 회원과 게시글을 조회하고 [PostLikeRepository](../src/main/java/com/byeolnight/repository/post/PostLikeRepository.java)에 추천을 저장한다. [PostLike](../src/main/java/com/byeolnight/entity/post/PostLike.java)는 회원과 게시글의 조합에 유일성 제약을 둔다.
3. [Post.increaseLikeCount()](../src/main/java/com/byeolnight/entity/post/Post.java)가 추천 수를 올린다. [PointService](../src/main/java/com/byeolnight/service/user/PointService.java)는 추천자와 작성자에게 각각 지급할 포인트를 계산하고 이력과 잔액을 갱신한다.

`likePost()`는 추천 저장과 추천 수 증가, 포인트 지급을 한 트랜잭션으로 묶는다. 중복 추천으로 저장에 실패하면 추천 수나 포인트만 늘어나는 일을 막기 위해서다. 추천자의 일일 적립 한도에 도달한 경우에는 추천이 정상 처리되고 작성자는 여전히 보상을 받는다.

## 설계 선택과 비용

| 선택 | 이유와 영향 |
| --- | --- |
| JPA 엔티티를 도메인 모델로 사용 | 소규모 서비스에서 같은 상태를 두 모델로 관리하고 매번 변환하는 비용을 줄였다. 대신 `Post`와 [User](../src/main/java/com/byeolnight/entity/user/User.java)는 JPA 매핑과 연관관계에 의존한다. |
| 상태 변경은 엔티티에, 여러 객체의 처리는 서비스에 배치 | `Post.blind()`는 숨김 여부와 시각, 사유를 함께 바꾼다. [PostReportService](../src/main/java/com/byeolnight/service/post/PostReportService.java)는 중복 신고를 확인하고 신고 수를 집계해 이 메서드를 호출할 시점을 결정한다. |
| 목록 조회와 응답 조립을 분리 | [PostQueryService](../src/main/java/com/byeolnight/service/post/PostQueryService.java)가 인기글을 조회하고 댓글 수를 한꺼번에 가져온다. [PostResponseAssembler](../src/main/java/com/byeolnight/service/assembler/PostResponseAssembler.java)는 이 값을 응답 DTO에 담는다. |

## 외부 연동 코드를 찾는 곳

공통 설정과 인증 필터는 [infrastructure](../src/main/java/com/byeolnight/infrastructure)에 있다. 기능에 따라 외부 서비스 호출을 담당하는 클래스는 해당 기능의 서비스 패키지에 둔다.

- [TokenService](../src/main/java/com/byeolnight/service/auth/TokenService.java)가 Redis에 갱신 토큰을 저장하고 대조한다.
- [S3Service](../src/main/java/com/byeolnight/service/file/S3Service.java)가 이미지 업로드와 객체 삭제를 담당한다. 처리 순서는 [이미지 업로드 과정](./11_image-upload-pipeline.md)에 정리했다.
- [WebSocketConfig](../src/main/java/com/byeolnight/config/WebSocketConfig.java)가 채팅 경로 `/ws`를 [ChatWebSocketHandler](../src/main/java/com/byeolnight/config/ChatWebSocketHandler.java)에 연결한다.

[다음 문서 · 04. 핵심 도메인별 구조](./04_core-domains.md)
