package com.byeolnight.config;

import com.byeolnight.entity.chat.ChatMessage;
import com.byeolnight.entity.user.User;
import com.byeolnight.repository.chat.ChatMessageRepository;
import com.byeolnight.repository.chat.ChatParticipationRepository;
import com.byeolnight.repository.user.UserRepository;
import com.byeolnight.service.certificate.CertificateService;
import com.byeolnight.service.chat.AdminChatService;
import com.byeolnight.service.chat.ChatService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("채팅 WebSocket 핸들러 테스트")
class ChatWebSocketHandlerTest {

    @Test
    @DisplayName("저장한 메시지의 ID와 한글 본문, 발신자, 시각을 WebSocket JSON으로 전달한다")
    void broadcastsSavedMessageAsJson() throws Exception {
        var messages = mock(ChatMessageRepository.class);
        var service = new ChatService(messages, mock(ChatParticipationRepository.class),
                mock(UserRepository.class), mock(CertificateService.class));
        ChatWebSocketSessionRegistry registry = mock(ChatWebSocketSessionRegistry.class);
        ObjectMapper mapper = new ObjectMapper();
        var handler = new ChatWebSocketHandler(service, mock(AdminChatService.class), mapper, registry);
        WebSocketSession session = mock(WebSocketSession.class);
        User user = User.builder().nickname("별지기").build();
        when(session.getAttributes()).thenReturn(Map.of(
                "authentication", new UsernamePasswordAuthenticationToken(user, null, List.of()),
                "clientIp", "127.0.0.1"));
        var savedAt = LocalDateTime.of(2026, 12, 22, 12, 30, 15);
        when(messages.save(any(ChatMessage.class)))
                .thenReturn(ChatMessage.builder().id(76L).timestamp(savedAt).build());

        handler.handleTextMessage(session, new TextMessage("""
                {"roomId":"public","message":"오늘의 별 🌠"}
                """));

        var sent = ArgumentCaptor.forClass(TextMessage.class);
        verify(registry).broadcast(sent.capture());
        var payload = mapper.readTree(sent.getValue().getPayload());
        assertThat(payload.path("id").asString()).isEqualTo("76");
        assertThat(payload.path("sender").asString()).isEqualTo("별지기");
        assertThat(payload.path("message").asString()).isEqualTo("오늘의 별 🌠");
        assertThat(payload.path("timestamp").asString()).isEqualTo(savedAt.toString());
        assertThat(payload.path("isBlinded").isBoolean()).isTrue();
        assertThat(payload.path("isBlinded").asBoolean()).isFalse();
    }

    @Test
    @DisplayName("닉네임이 복원된 인증 사용자 세션을 등록한다")
    void registersAuthenticatedUserWithNickname() {
        ChatWebSocketSessionRegistry registry = mock(ChatWebSocketSessionRegistry.class);
        ChatWebSocketHandler handler = handler(registry);
        User user = User.builder()
                .id(42L)
                .email("member@example.com")
                .nickname("별지기")
                .role(User.Role.USER)
                .status(User.UserStatus.ACTIVE)
                .build();
        WebSocketSession session = mock(WebSocketSession.class);
        when(session.getId()).thenReturn("session-1");
        when(session.getAttributes()).thenReturn(Map.of(
                "authentication",
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities())));

        handler.afterConnectionEstablished(session);

        verify(registry).register("별지기", session);
    }

    @Test
    @DisplayName("닉네임이 없는 불완전한 JWT 사용자는 세션 인덱스에 등록하지 않는다")
    void doesNotRegisterIncompleteJwtPrincipal() {
        ChatWebSocketSessionRegistry registry = mock(ChatWebSocketSessionRegistry.class);
        ChatWebSocketHandler handler = handler(registry);
        User incompleteUser = User.builder()
                .id(42L)
                .email("member@example.com")
                .role(User.Role.USER)
                .status(User.UserStatus.ACTIVE)
                .build();
        WebSocketSession session = mock(WebSocketSession.class);
        when(session.getAttributes()).thenReturn(Map.of(
                "authentication",
                new UsernamePasswordAuthenticationToken(incompleteUser, null, List.of())));

        handler.afterConnectionEstablished(session);

        verify(registry, never()).register(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    private ChatWebSocketHandler handler(ChatWebSocketSessionRegistry registry) {
        return new ChatWebSocketHandler(
                mock(ChatService.class),
                mock(AdminChatService.class),
                new ObjectMapper(),
                registry);
    }
}
