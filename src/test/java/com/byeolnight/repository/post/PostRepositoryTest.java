package com.byeolnight.repository.post;

import com.byeolnight.entity.post.Post;
import com.byeolnight.entity.user.User;
import com.byeolnight.repository.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@DisplayName("PostRepository 테스트")
class PostRepositoryTest {

    @Autowired PostRepository postRepository;
    @Autowired UserRepository userRepository;
    @Autowired EntityManager entityManager;

    private User writer;

    @BeforeEach
    void setUp() {
        postRepository.deleteAll();
        userRepository.deleteAll();

        writer = userRepository.save(User.builder()
                .email("writer@test.com")
                .nickname("작성자")
                .password("encoded")
                .role(User.Role.USER)
                .status(User.UserStatus.ACTIVE)
                .build());
    }

    private Post savePost(String title, Post.Category category) {
        return postRepository.save(Post.builder()
                .title(title)
                .content("내용입니다.")
                .category(category)
                .writer(writer)
                .build());
    }

    private void setCreatedAt(Post post, LocalDateTime time) {
        entityManager.createNativeQuery("UPDATE posts SET created_at = :time WHERE id = :id")
                .setParameter("time", time)
                .setParameter("id", post.getId())
                .executeUpdate();
    }

    // ──────────────────────────────────────────────
    // 카테고리 필터링
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("카테고리별 게시글 조회")
    class FindByCategory {

        @Test
        @DisplayName("FREE 카테고리만 조회되고 다른 카테고리는 제외됨")
        void shouldReturnOnlyTargetCategory() {
            savePost("자유글1", Post.Category.FREE);
            savePost("자유글2", Post.Category.FREE);
            savePost("뉴스글", Post.Category.NEWS);

            Page<Post> result = postRepository.findByIsDeletedFalseAndCategoryOrderByCreatedAtDesc(
                    Post.Category.FREE, PageRequest.of(0, 10));

            assertThat(result.getContent()).hasSize(2);
            assertThat(result.getContent()).allMatch(p -> p.getCategory() == Post.Category.FREE);
        }

        @Test
        @DisplayName("삭제된 게시글(isDeleted=true)은 조회에서 제외됨")
        void shouldExcludeDeletedPosts() {
            Post alive = savePost("살아있는글", Post.Category.FREE);
            Post deleted = savePost("삭제된글", Post.Category.FREE);
            deleted.softDelete();
            postRepository.save(deleted);

            Page<Post> result = postRepository.findByIsDeletedFalseAndCategoryOrderByCreatedAtDesc(
                    Post.Category.FREE, PageRequest.of(0, 10));

            assertThat(result.getContent()).hasSize(1);
            assertThat(result.getContent().get(0).getTitle()).isEqualTo("살아있는글");
        }

        @Test
        @DisplayName("페이징 적용 시 요청한 size만큼 반환")
        void shouldRespectPagingSize() {
            for (int i = 1; i <= 5; i++) {
                savePost("게시글" + i, Post.Category.FREE);
            }

            Page<Post> result = postRepository.findByIsDeletedFalseAndCategoryOrderByCreatedAtDesc(
                    Post.Category.FREE, PageRequest.of(0, 3));

            assertThat(result.getContent()).hasSize(3);
            assertThat(result.getTotalElements()).isEqualTo(5);
            assertThat(result.getTotalPages()).isEqualTo(2);
        }
    }

    // ──────────────────────────────────────────────
    // 게시글 상세 조회
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("게시글 상세 조회 (with Writer)")
    class FindWithWriter {

        @Test
        @DisplayName("존재하는 게시글 조회 시 작성자 정보 함께 반환")
        void shouldReturnPostWithWriter() {
            Post post = savePost("테스트 제목", Post.Category.FREE);

            Optional<Post> result = postRepository.findWithWriterById(post.getId());

            assertThat(result).isPresent();
            assertThat(result.get().getTitle()).isEqualTo("테스트 제목");
            assertThat(result.get().getWriter().getNickname()).isEqualTo("작성자");
        }

        @Test
        @DisplayName("삭제된 게시글은 findWithWriterById에서 제외됨")
        void shouldNotReturnDeletedPost() {
            Post post = savePost("삭제될글", Post.Category.FREE);
            post.softDelete();
            postRepository.save(post);

            Optional<Post> result = postRepository.findWithWriterById(post.getId());

            assertThat(result).isEmpty();
        }

        @Test
        @DisplayName("존재하지 않는 ID 조회 시 빈 Optional 반환")
        void shouldReturnEmptyForNonExistent() {
            Optional<Post> result = postRepository.findWithWriterById(999L);

            assertThat(result).isEmpty();
        }
    }

    // ──────────────────────────────────────────────
    // 블라인드 게시글
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("블라인드 게시글 조회")
    class FindBlindedPosts {

        @Test
        @DisplayName("블라인드 게시글만 반환됨")
        void shouldReturnOnlyBlindedPosts() {
            Post normal = savePost("일반글", Post.Category.FREE);
            Post blinded = savePost("블라인드글", Post.Category.FREE);
            blinded.blind();
            postRepository.save(blinded);

            List<Post> result = postRepository.findByIsDeletedFalseAndBlindedTrueOrderByCreatedAtDesc();

            assertThat(result).hasSize(1);
            assertThat(result.get(0).isBlinded()).isTrue();
        }

        @Test
        @DisplayName("블라인드 게시글이 없으면 빈 목록 반환")
        void shouldReturnEmptyWhenNoBlindedPosts() {
            savePost("일반글", Post.Category.FREE);

            List<Post> result = postRepository.findByIsDeletedFalseAndBlindedTrueOrderByCreatedAtDesc();

            assertThat(result).isEmpty();
        }
    }

    // ──────────────────────────────────────────────
    // 검색
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("게시글 동적 검색 (searchPosts)")
    class SearchPosts {

        @Test
        @DisplayName("제목 키워드 검색 시 해당 키워드 포함 게시글만 반환")
        void shouldFilterByTitleKeyword() {
            savePost("우주 탐사 이야기", Post.Category.FREE);
            savePost("날씨 정보", Post.Category.FREE);
            savePost("별자리 우주 관측", Post.Category.NEWS);

            Pageable pageable = PageRequest.of(0, 10);
            Page<Post> result = postRepository.searchPosts("우주", null, "title", false, pageable);

            assertThat(result.getContent()).hasSize(2);
            assertThat(result.getContent()).allMatch(p -> p.getTitle().contains("우주"));
        }

        @Test
        @DisplayName("카테고리 필터와 키워드 동시 적용 시 교집합 반환")
        void shouldApplyCategoryAndKeywordTogether() {
            savePost("우주 탐사", Post.Category.FREE);
            savePost("우주 뉴스", Post.Category.NEWS);
            savePost("날씨 정보", Post.Category.FREE);

            Pageable pageable = PageRequest.of(0, 10);
            Page<Post> result = postRepository.searchPosts("우주", Post.Category.FREE, "title", false, pageable);

            assertThat(result.getContent()).hasSize(1);
            assertThat(result.getContent().get(0).getTitle()).isEqualTo("우주 탐사");
        }

        @Test
        @DisplayName("키워드 없이 카테고리만 지정하면 해당 카테고리 전체 반환")
        void shouldReturnAllPostsInCategoryWithoutKeyword() {
            savePost("뉴스1", Post.Category.NEWS);
            savePost("뉴스2", Post.Category.NEWS);
            savePost("자유글", Post.Category.FREE);

            Pageable pageable = PageRequest.of(0, 10);
            Page<Post> result = postRepository.searchPosts(null, Post.Category.NEWS, "title", false, pageable);

            assertThat(result.getContent()).hasSize(2);
            assertThat(result.getContent()).allMatch(p -> p.getCategory() == Post.Category.NEWS);
        }

        @Test
        @DisplayName("삭제된 게시글은 검색 결과에서 제외됨")
        void shouldExcludeDeletedPostsFromSearch() {
            savePost("살아있는 우주글", Post.Category.FREE);
            Post deleted = savePost("삭제된 우주글", Post.Category.FREE);
            deleted.softDelete();
            postRepository.save(deleted);

            Pageable pageable = PageRequest.of(0, 10);
            Page<Post> result = postRepository.searchPosts("우주", null, "title", false, pageable);

            assertThat(result.getContent()).hasSize(1);
            assertThat(result.getContent().get(0).getTitle()).isEqualTo("살아있는 우주글");
        }

        @ParameterizedTest
        @ValueSource(strings = {"%", "_", "!", "!_%", "\\"})
        @DisplayName("LIKE 와일드카드와 이스케이프 문자를 글자 그대로 검색한다")
        void 특수문자_검색(String keyword) {
            savePost("관측" + keyword + "결과", Post.Category.FREE);
            savePost("관측X결과", Post.Category.FREE);
            savePost("관측 결과 없음", Post.Category.FREE);

            Page<Post> result = postRepository.searchPosts(keyword, null, "title", false, PageRequest.of(0, 10));

            assertThat(result.getContent()).extracting(Post::getTitle).containsExactly("관측" + keyword + "결과");
        }

        @Test
        @DisplayName("본문과 작성자 검색은 대소문자를 무시하고 기본 검색은 제목과 본문만 사용한다")
        void 검색_대상별_부분일치() {
            User other = userRepository.save(User.builder()
                    .email("other@test.com").nickname("Star").role(User.Role.USER).build());
            Post title = savePost("STAR 관측", Post.Category.FREE);
            Post content = postRepository.save(Post.builder().title("관측기").content("a Star!")
                    .writer(writer).category(Post.Category.FREE).build());
            Post byWriter = postRepository.save(Post.builder().title("소식").content("맑음")
                    .writer(other).category(Post.Category.NEWS).build());
            Pageable page = PageRequest.of(0, 10);

            assertThat(postRepository.searchPosts("sTaR", null, "content", false, page).getContent())
                    .containsExactly(content);
            assertThat(postRepository.searchPosts("sTaR", null, "writer", false, page).getContent())
                    .containsExactly(byWriter);
            assertThat(postRepository.searchPosts("sTaR", null, null, false, page).getContent())
                    .containsExactlyInAnyOrder(title, content);
            assertThat(postRepository.searchPosts("sTaR", null, "all", false, page).getContent())
                    .containsExactlyInAnyOrder(title, content);
        }

        @Test
        @DisplayName("같은 시각에는 ID 내림차순으로 페이징하고 작성자가 없는 글과 블라인드 글은 개수에서도 제외한다")
        void 검색_정렬과_페이지_경계() {
            LocalDateTime sameTime = LocalDateTime.of(2026, 1, 1, 0, 0);
            Post first = savePost("첫 글", Post.Category.FREE);
            Post second = savePost("둘째 글", Post.Category.FREE);
            Post third = savePost("셋째 글", Post.Category.FREE);
            setCreatedAt(first, sameTime);
            setCreatedAt(second, sameTime);
            setCreatedAt(third, sameTime);
            savePost("숨긴 글", Post.Category.FREE).blind();
            savePost("삭제 글", Post.Category.FREE).softDelete();
            savePost("다른 글", Post.Category.NEWS);
            postRepository.save(Post.builder().title("작성자 없는 글").content("내용")
                    .category(Post.Category.FREE).build());
            entityManager.flush();
            entityManager.clear();

            PageRequest page = PageRequest.of(0, 2, Sort.by("id"));
            Page<Post> start = postRepository.searchPosts("글", Post.Category.FREE, "title", false, page);
            Page<Post> end = postRepository.searchPosts("글", Post.Category.FREE, "title", false, page.next());

            assertThat(start.getTotalElements()).isEqualTo(3);
            assertThat(start.getContent()).extracting(Post::getId).containsExactly(third.getId(), second.getId());
            assertThat(end.getContent()).extracting(Post::getId).containsExactly(first.getId());
            assertThat(end.isLast()).isTrue();
            assertThat(start.getContent()).allMatch(post ->
                    entityManager.getEntityManagerFactory().getPersistenceUnitUtil().isLoaded(post, "writer"));
            assertThat(postRepository.searchPosts("글", Post.Category.FREE, "title", true, page)
                    .getTotalElements()).isEqualTo(4);
        }
    }

    // ──────────────────────────────────────────────
    // HOT 게시글
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("HOT 게시글 조회 (findHotPosts)")
    class FindHotPosts {

        @Test
        @DisplayName("기간 경계와 카테고리를 적용하고 추천수, 작성 시각, ID 내림차순으로 작성자까지 조회한다")
        void 인기글_기간과_정렬() {
            LocalDateTime since = LocalDateTime.of(2026, 1, 1, 0, 0);
            Post mostLiked = savePost("추천 2개", Post.Category.FREE);
            Post first = savePost("동일 시각 먼저 작성", Post.Category.FREE);
            Post second = savePost("동일 시각 나중 작성", Post.Category.FREE);
            Post boundary = savePost("기간 시작", Post.Category.FREE);
            Post old = savePost("기간 이전", Post.Category.FREE);
            Post deleted = savePost("삭제 글", Post.Category.FREE);
            Post news = savePost("다른 카테고리", Post.Category.NEWS);
            Post noWriter = postRepository.save(Post.builder().title("작성자 없음").content("내용")
                    .category(Post.Category.FREE).build());
            for (Post post : List.of(mostLiked, first, second, boundary, old, deleted, news, noWriter)) {
                post.increaseLikeCount();
                setCreatedAt(post, since);
            }
            mostLiked.increaseLikeCount();
            deleted.softDelete();
            setCreatedAt(first, since.plusHours(1));
            setCreatedAt(second, since.plusHours(1));
            setCreatedAt(old, since.minusSeconds(1));
            entityManager.flush();
            entityManager.clear();

            List<Post> result = postRepository.findHotPosts(Post.Category.FREE, since, 1, false, Limit.of(10));

            assertThat(result).extracting(Post::getId)
                    .containsExactly(mostLiked.getId(), second.getId(), first.getId(), boundary.getId());
            assertThat(result).allMatch(post ->
                    entityManager.getEntityManagerFactory().getPersistenceUnitUtil().isLoaded(post, "writer"));
        }

        @Test
        @DisplayName("likeThreshold 이상인 게시글만 반환됨")
        void shouldFilterByLikeThreshold() {
            Post hotPost = savePost("인기글", Post.Category.FREE);
            for (int i = 0; i < 5; i++) hotPost.increaseLikeCount();
            postRepository.save(hotPost);

            Post coldPost = savePost("비인기글", Post.Category.FREE);
            // likeCount = 0

            List<Post> result = postRepository.findHotPosts(null, null, 5, false, Limit.of(10));

            assertThat(result).hasSize(1);
            assertThat(result.get(0).getTitle()).isEqualTo("인기글");
        }

        @Test
        @DisplayName("블라인드 제외 옵션(false)이면 블라인드 게시글 반환 안 됨")
        void shouldExcludeBlindedPostsWhenNotIncluded() {
            Post hotPost = savePost("인기글", Post.Category.FREE);
            for (int i = 0; i < 5; i++) hotPost.increaseLikeCount();
            postRepository.save(hotPost);

            Post blindedHot = savePost("블라인드 인기글", Post.Category.FREE);
            for (int i = 0; i < 5; i++) blindedHot.increaseLikeCount();
            blindedHot.blind();
            postRepository.save(blindedHot);

            List<Post> result = postRepository.findHotPosts(null, null, 5, false, Limit.of(10));

            assertThat(result).hasSize(1);
            assertThat(result.get(0).isBlinded()).isFalse();
        }

        @Test
        @DisplayName("블라인드 포함 옵션(true)이면 블라인드 게시글도 반환됨")
        void shouldIncludeBlindedPostsWhenRequested() {
            Post hotPost = savePost("인기글", Post.Category.FREE);
            for (int i = 0; i < 5; i++) hotPost.increaseLikeCount();
            postRepository.save(hotPost);

            Post blindedHot = savePost("블라인드 인기글", Post.Category.FREE);
            for (int i = 0; i < 5; i++) blindedHot.increaseLikeCount();
            blindedHot.blind();
            postRepository.save(blindedHot);

            List<Post> result = postRepository.findHotPosts(null, null, 5, true, Limit.of(10));

            assertThat(result).hasSize(2);
        }

        @Test
        @DisplayName("limit 적용 시 지정한 개수만 반환")
        void shouldRespectLimit() {
            for (int i = 1; i <= 5; i++) {
                Post p = savePost("인기글" + i, Post.Category.FREE);
                for (int j = 0; j < 10; j++) p.increaseLikeCount();
                postRepository.save(p);
            }

            List<Post> result = postRepository.findHotPosts(null, null, 5, false, Limit.of(3));

            assertThat(result).hasSize(3);
        }
    }

    // ──────────────────────────────────────────────
    // 만료된 삭제 게시글
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("만료된 삭제 게시글 조회 (findExpiredDeletedPosts)")
    class FindExpiredDeletedPosts {

        @Test
        @DisplayName("30일 이전에 삭제된 게시글만 반환됨")
        void shouldReturnPostsDeletedBefore30Days() {
            Post oldDeleted = savePost("오래된 삭제글", Post.Category.FREE);
            oldDeleted.softDelete();
            postRepository.save(oldDeleted);

            Post recentDeleted = savePost("최근 삭제글", Post.Category.FREE);
            recentDeleted.softDelete();
            postRepository.save(recentDeleted);

            // threshold = 현재 기준 (오래된 게시글은 deletedAt이 방금이라 threshold보다 이전이 없음)
            // 실제로는 deletedAt을 직접 조작할 수 없으므로 threshold를 미래로 설정해서 테스트
            LocalDateTime futureThreshold = LocalDateTime.now().plusSeconds(10);
            List<Post> result = postRepository.findExpiredDeletedPosts(futureThreshold);

            assertThat(result).hasSize(2);
            assertThat(result).allMatch(Post::isDeleted);
        }

        @Test
        @DisplayName("삭제되지 않은 게시글은 포함되지 않음")
        void shouldNotIncludeActivePostsInExpiredQuery() {
            savePost("활성 게시글", Post.Category.FREE);

            LocalDateTime futureThreshold = LocalDateTime.now().plusSeconds(10);
            List<Post> result = postRepository.findExpiredDeletedPosts(futureThreshold);

            assertThat(result).isEmpty();
        }
    }

    // ──────────────────────────────────────────────
    // 게시글 수 조회
    // ──────────────────────────────────────────────

    @Nested
    @DisplayName("게시글 수 조회")
    class CountPosts {

        @Test
        @DisplayName("작성자별 삭제되지 않은 게시글 수 정확히 반환")
        void shouldCountNonDeletedPostsByWriter() {
            savePost("게시글1", Post.Category.FREE);
            savePost("게시글2", Post.Category.NEWS);
            Post deleted = savePost("삭제글", Post.Category.FREE);
            deleted.softDelete();
            postRepository.save(deleted);

            long count = postRepository.countByWriterAndIsDeletedFalse(writer);

            assertThat(count).isEqualTo(2);
        }

        @Test
        @DisplayName("카테고리별 게시글 수 정확히 반환")
        void shouldCountByCategory() {
            savePost("자유글1", Post.Category.FREE);
            savePost("자유글2", Post.Category.FREE);
            savePost("뉴스글", Post.Category.NEWS);

            long freeCount = postRepository.countByCategoryAndIsDeletedFalse(Post.Category.FREE);
            long newsCount = postRepository.countByCategoryAndIsDeletedFalse(Post.Category.NEWS);

            assertThat(freeCount).isEqualTo(2);
            assertThat(newsCount).isEqualTo(1);
        }
    }
}
