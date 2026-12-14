package com.byeolnight.repository.post;

import com.byeolnight.entity.post.Post;
import com.byeolnight.entity.user.User;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.query.EscapeCharacter;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

record PostSearch(String keyword, Post.Category category, String searchType, boolean includeBlinded)
        implements Specification<Post> {

    private static final EscapeCharacter ESCAPE = EscapeCharacter.of('!');

    @Override
    public Predicate toPredicate(Root<Post> post, CriteriaQuery<?> query, CriteriaBuilder cb) {
        // writer_id에 외래 키 제약이 없으므로 개수 쿼리도 실제 작성자가 있는 글만 센다.
        Join<Post, User> writer = post.join("writer");
        List<Predicate> filters = new ArrayList<>();
        filters.add(cb.isFalse(post.get("isDeleted")));
        if (!includeBlinded) {
            filters.add(cb.isFalse(post.get("blinded")));
        }
        if (category != null) {
            filters.add(cb.equal(post.get("category"), category));
        }
        if (keyword != null && !keyword.isBlank()) {
            String pattern = "%" + ESCAPE.escape(keyword.toLowerCase(Locale.ROOT)) + "%";
            char escape = ESCAPE.getEscapeCharacter();
            filters.add(switch (searchType) {
                case "title" -> cb.like(cb.lower(post.get("title")), pattern, escape);
                case "content" -> cb.like(cb.lower(post.get("content")), pattern, escape);
                case "writer" -> cb.like(cb.lower(writer.get("nickname")), pattern, escape);
                case null, default -> cb.or(
                        cb.like(cb.lower(post.get("title")), pattern, escape),
                        cb.like(cb.lower(post.get("content")), pattern, escape));
            });
        }
        return cb.and(filters);
    }
}
