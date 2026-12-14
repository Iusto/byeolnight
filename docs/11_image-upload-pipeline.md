# 11. 이미지 업로드 파이프라인

> 이미지가 검열 전에 CloudFront로 노출되지 않도록 서버 검열 후 공개 저장한다.

## 처리 흐름

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Backend
    participant GV as Google Vision API
    participant S3 as AWS S3
    participant CF as CloudFront

    C->>B: POST /api/files/upload (multipart/form-data)
    B->>B: 파일명·확장자·크기 검증
    B->>GV: SafeSearch 검열
    alt 검열 실패 또는 부적절
        B-->>C: 400 오류
    else 안전
        B->>S3: uploads/{uuid}.{ext} 저장
        B->>B: File PENDING 저장
        B-->>C: 공개 URL·s3Key 반환
        C->>B: 게시글 저장
        B->>B: File CONFIRMED 전환
        C->>CF: 이미지 조회
    end
```

## 보안 불변식

- S3 `PutObject`는 `GoogleVisionService.isImageSafe()`가 `true`를 반환한 뒤에만 실행한다.
- Vision API 오류나 응답 누락은 안전하다고 간주하지 않고 업로드를 거부한다(fail closed).
- 클라이언트가 S3에 직접 업로드할 수 있는 Presigned URL API는 제공하지 않는다.
- SVG는 허용하지 않으며 `jpg`, `jpeg`, `png`, `gif`, `webp`, `bmp`만 허용한다.
- 파일은 최대 10MB이며 Nginx와 multipart 요청 한도는 헤더 여유를 포함해 12MB다.
- Redis 기반 IP별 횟수·용량·동시 업로드 제한을 적용하고 완료 시 동시 실행 슬롯을 해제한다.

## 게시글 작성과 수정

[작성 폼](../byeolnight-frontend/src/components/post/PostForm.tsx)은 파일 선택, 붙여넣기와 드롭을 같은 서버 업로드 경로로 처리한다. 업로드가 성공하면 URL을 본문에 삽입하고 첨부 목록에 `s3Key`를 보관한다. 이미지 크기는 마크다운 제목에 `width=320 height=180` 형식으로 저장한다.

수정 요청에서 빠진 첨부는 서버에서 삭제되므로 [본문의 이미지 주소](../byeolnight-frontend/src/components/post/postMarkdown.ts)와 첨부의 URL을 비교할 때 크기 정보를 분리한다. 처음부터 본문 밖에 있던 첨부는 사용자가 직접 삭제할 때까지 유지한다.

## 이미지 업로드 시 MySQL 오류 1364

[2026년 12월 14일 장애](https://github.com/Iusto/byeolnight/pull/198)에서는 이미지 업로드 요청이 HTTP 500으로 끝났다. 앱 로그와 `file` 테이블을 대조하니 Hibernate의 기본 이름 변환이 바뀌면서 `s3key`와 `s3_key`가 모두 필수 컬럼으로 남아 있었다. 앱이 새 컬럼에만 값을 쓰자 MySQL이 저장을 거부했다.

[파일 엔티티](../src/main/java/com/byeolnight/entity/file/File.java)에 `s3_key`를 명시했다. [마이그레이션](../db/migration/20261214_unify_file_s3_key.sql)은 구 컬럼만 있으면 이름을 바꾼다. 두 컬럼이 공존하면 빈 새 컬럼에만 키를 복사한다. 대소문자와 끝 공백까지 바이트 단위로 대조해 값이 다르면 복사를 롤백하고, 일치할 때만 구 컬럼을 제거한다. 양쪽이 모두 빈 행은 그대로 둔다.

## 주요 구현

| 역할 | 파일 |
|---|---|
| 업로드 API | `controller/file/FileController.java` |
| 파일 형식·크기 검증 | `service/file/SecureS3Service.java` |
| Vision 검열 후 S3 저장 | `service/file/S3Service.java` |
| SafeSearch 호출 | `service/file/GoogleVisionService.java` |
| 프론트 업로드 | `byeolnight-frontend/src/lib/s3Upload.ts` |

`FileStatus.PENDING`은 검열 미완료 상태가 아니라 **검열은 통과했지만 게시글에 아직 연결되지 않은 상태**다. 게시글 저장 시 `CONFIRMED`로 전환하며, 7일 이상 남은 PENDING 파일은 고아 파일 정리 대상이다.

## 검증

- `SecureS3ServiceTest`: 허용하지 않는 형식과 확장자·Content-Type 불일치가 S3 서비스 호출 전에 거부되는지 확인한다.
- `S3ServiceTest`: 검열 거부 또는 Vision API 오류 시 S3 클라이언트를 열거나 File 레코드를 저장하지 않는지 확인한다.
- [MySQL CI](../.github/workflows/ci.yml)는 키 충돌 시 롤백, 마이그레이션 재실행, 구 컬럼만 있는 경우와 새 파일 저장을 검증한다.
- [편집기 테스트](../byeolnight-frontend/test/postEditor.test.mjs)는 마크다운을 다시 편집할 때 이미지 크기와 원래 첨부 URL이 유지되는지, 삭제한 이미지만 빠지는지 확인한다.
