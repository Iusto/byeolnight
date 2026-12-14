/**
 * 게시글 이미지 파일 DTO
 */
export interface FileDto {
  /** 게시글 상세 조회에서만 제공하는 서버 첨부 식별자 */
  id?: number;
  originalName: string;
  s3Key: string;
  url: string;
}

/**
 * CloudFront 이미지 조회 URL 응답
 */
export interface ViewUrlResponse {
  viewUrl: string;
  s3Key: string;
}

/**
 * 이미지 업로드 결과
 */
export interface UploadResult {
  url: string;
  s3Key: string;
  originalName: string;
  contentType: string;
  size: number;
  validated: boolean;
}
