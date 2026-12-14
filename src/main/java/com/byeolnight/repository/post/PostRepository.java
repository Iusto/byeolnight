package com.byeolnight.repository.post;

import com.byeolnight.entity.post.Post;
import com.byeolnight.entity.post.Post.Category;
import com.byeolnight.entity.user.User;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;



@Repository
public interface PostRepository extends JpaRepository<Post, Long>, JpaSpecificationExecutor<Post> {

    @Override
    @EntityGraph(attributePaths = "writer")
    Page<Post> findAll(Specification<Post> spec, Pageable pageable);

    default Page<Post> searchPosts(String keyword, Category category, String searchType,
                                   boolean includeBlinded, Pageable pageable) {
        Sort newest = Sort.by(Sort.Direction.DESC, "createdAt", "id");
        Pageable page = pageable.isPaged()
                ? PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), newest)
                : Pageable.unpaged(newest);
        return findAll(new PostSearch(keyword, category, searchType, includeBlinded), page);
    }

    @Query("""
        SELECT p FROM Post p JOIN FETCH p.writer
        WHERE p.isDeleted = false AND p.likeCount >= :likeThreshold
          AND (:includeBlinded = true OR p.blinded = false)
          AND (:category IS NULL OR p.category = :category)
          AND (:threshold IS NULL OR p.createdAt >= :threshold)
        ORDER BY p.likeCount DESC, p.createdAt DESC, p.id DESC
        """)
    List<Post> findHotPosts(@Param("category") Category category,
                            @Param("threshold") LocalDateTime threshold,
                            @Param("likeThreshold") int likeThreshold,
                            @Param("includeBlinded") boolean includeBlinded,
                            Limit limit);

    /**
     * [게시판 화면] 카테고리별 최신순 게시글 조회 (블라인드 포함, 작성자 존재 확인)
     * - 조건: 삭제되지 않고 작성자가 존재하는 게시글
     * - 정렬: 작성일 내림차순
     */
    @Query("""
    SELECT p FROM Post p
    JOIN p.writer w
    WHERE p.isDeleted = false
      AND p.category = :category
    ORDER BY p.createdAt DESC
    """)
    Page<Post> findByIsDeletedFalseAndCategoryOrderByCreatedAtDesc(@Param("category") Category category, Pageable pageable);



    /**
     * [게시판 - 추천순 정렬 시] 전체 게시글을 추천수 기준으로 정렬 (블라인드 포함, 작성자 존재 확인)
     * - 조건: 삭제되지 않고 작성자가 존재하는 게시글
     * - 정렬: 추천수 내림차순
     */
    @Query("""
    SELECT p FROM Post p
    JOIN p.writer w
    WHERE p.isDeleted = false
      AND p.category = :category
    ORDER BY p.likeCount DESC
    """)
    Page<Post> findByIsDeletedFalseAndCategoryOrderByLikeCountDesc(@Param("category") Category category, Pageable pageable);

    /**
     * [게시글 상세조회] 게시글 + 작성자 정보 즉시 로딩
     * - 조건: 삭제되지 않고 작성자가 탈퇴하지 않은 게시글 (블라인드 포함, 접근 제어는 Service에서 처리)
     * - 사용처: 게시글 상세 화면
     */
    @Query("""
    SELECT p FROM Post p
    JOIN FETCH p.writer w
    WHERE p.id = :id AND p.isDeleted = false
    """)
    Optional<Post> findWithWriterById(@Param("id") Long id);

    /**
     * [관리자 페이지용] 블라인드 처리된 게시글 목록
     * - 조건: 삭제되지 않고 블라인드 상태인 게시글
     */
    List<Post> findByIsDeletedFalseAndBlindedTrueOrderByCreatedAtDesc();
    
    /**
     * [관리자 페이지용] 삭제된 게시글 목록
     */
    List<Post> findByIsDeletedTrueOrderByCreatedAtDesc();



    /**
     * 사용자별 작성 게시글 수 조회 (삭제되지 않은 것만)
     */
    long countByWriterAndIsDeletedFalse(User writer);

    /**
     * 사용자별 특정 카테고리 게시글 수 조회 (삭제되지 않은 것만)
     */
    long countByWriterAndCategoryAndIsDeletedFalse(User writer, Category category);
    
    /**
     * 사용자가 작성한 서로 다른 카테고리 수 조회
     */
    @Query("SELECT COUNT(DISTINCT p.category) FROM Post p WHERE p.writer = :writer AND p.isDeleted = false")
    long countDistinctCategoriesByWriter(@Param("writer") User writer);
    


    /**
     * 사용자별 작성 게시글 조회 (삭제되지 않은 것만)
     */
    Page<Post> findByWriterAndIsDeletedFalseOrderByCreatedAtDesc(User writer, Pageable pageable);

    
    /**
     * 토론 주제 관련 쿼리
     */
    List<Post> findByDiscussionTopicTrueAndPinnedTrue();
    
    List<Post> findByDiscussionTopicTrueAndCreatedAtAfter(LocalDateTime since);
    
    @Query("SELECT p FROM Post p WHERE p.discussionTopic = true AND p.pinned = true ORDER BY p.createdAt DESC")
    java.util.Optional<Post> findTodayDiscussionTopic();
    
    @Query("SELECT p FROM Post p WHERE p.originTopicId = :topicId AND p.isDeleted = false ORDER BY p.createdAt DESC")
    Page<Post> findRelatedOpinionPosts(@Param("topicId") Long topicId, Pageable pageable);
    
    Page<Post> findByCategoryAndDiscussionTopicFalseAndIsDeletedFalse(Category category, Pageable pageable);
    
    /**
     * 30일 이상 지난 삭제된 게시글 조회
     */
    @Query("SELECT p FROM Post p WHERE p.isDeleted = true AND p.deletedAt < :threshold")
    List<Post> findExpiredDeletedPosts(@Param("threshold") LocalDateTime threshold);

    /**
     * 게시글 내용에 특정 문자열이 포함된 게시글 존재 여부 확인 (S3 파일 사용 여부 체크용)
     */
    boolean existsByContentContaining(String content);
    
    /**
     * 카테고리별 삭제되지 않은 게시글 개수 조회
     */
    long countByCategoryAndIsDeletedFalse(Category category);

    /**
     * 블라인드 처리되지 않고 삭제되지 않은 게시글만 조회 (사이트맵용)
     */
    Page<Post> findByBlindedFalseAndIsDeletedFalse(Pageable pageable);
    
    /**
     * 카테고리별 게시글 개수 조회 (삭제된 것 포함)
     */
    long countByCategory(Category category);
    
    /**
     * 카테고리별 최신 게시글 조회
     */
    Optional<Post> findFirstByCategoryOrderByCreatedAtDesc(Category category);
    
    /**
     * 특정 카테고리의 특정 날짜 이후 게시글 개수 조회
     */
    long countByCategoryAndCreatedAtAfter(Category category, LocalDateTime createdAt);
    
    /**
     * 작성자가 삭제된 게시글 개수 조회 (고아 게시글)
     */
    @Query("""
    SELECT COUNT(p) FROM Post p 
    WHERE p.writer IS NULL OR p.writer.id NOT IN (
        SELECT u.id FROM User u WHERE u.status != 'WITHDRAWN'
    )
    """)
    long countPostsWithDeletedWriter();
    
    /**
     * 작성자가 삭제된 게시글을 소프트 삭제 처리
     */
    @Modifying
    @Query("""
    UPDATE Post p SET p.isDeleted = true, p.deletedAt = CURRENT_TIMESTAMP 
    WHERE p.isDeleted = false AND (
        p.writer IS NULL OR p.writer.id NOT IN (
            SELECT u.id FROM User u WHERE u.status != 'WITHDRAWN'
        )
    )
    """)
    int softDeletePostsWithDeletedWriter();
    

}
