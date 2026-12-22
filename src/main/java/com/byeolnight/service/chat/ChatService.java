package com.byeolnight.service.chat;

import com.byeolnight.entity.chat.ChatMessage;
import com.byeolnight.repository.chat.ChatMessageRepository;
import com.byeolnight.dto.chat.ChatMessageDto;
import com.byeolnight.entity.chat.ChatParticipation;
import com.byeolnight.entity.user.User;
import com.byeolnight.infrastructure.exception.InvalidRequestException;
import com.byeolnight.repository.user.UserRepository;
import com.byeolnight.service.certificate.CertificateService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final com.byeolnight.repository.chat.ChatParticipationRepository chatParticipationRepository;
    private final UserRepository userRepository;
    private final CertificateService certificateService;


    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ChatMessageDto> getRecentMessages(String roomId) {
        return getRecentMessages(roomId, 100);
    }
    
    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ChatMessageDto> getRecentMessages(String roomId, int limit) {
        List<ChatMessageDto> messages = chatMessageRepository.findRecentByRoomIdOrderByIdDesc(roomId,
                org.springframework.data.domain.PageRequest.of(0, limit))
                .stream()
                .map(entity -> ChatMessageDto.builder()
                        .id(entity.getId().toString())
                        .roomId(entity.getRoomId())
                        .sender(entity.getSender())
                        .senderIcon(entity.getSenderIcon())
                        .message(entity.getMessage())
                        .ipAddress(entity.getIpAddress())
                        .timestamp(entity.getTimestamp())
                        .isBlinded(entity.getIsBlinded())
                        .build())
                .collect(java.util.stream.Collectors.toList());
        java.util.Collections.reverse(messages);
        return messages;
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ChatMessageDto> getBlindedMessages(int limit) {
        return chatMessageRepository.findByIsBlindedTrueOrderByBlindedAtDesc(
                org.springframework.data.domain.PageRequest.of(0, limit))
                .stream()
                .map(entity -> ChatMessageDto.builder()
                        .id(entity.getId().toString())
                        .roomId(entity.getRoomId())
                        .sender(entity.getSender())
                        .senderIcon(entity.getSenderIcon())
                        .message(entity.getMessage())
                        .ipAddress(entity.getIpAddress())
                        .timestamp(entity.getTimestamp())
                        .isBlinded(entity.getIsBlinded())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<ChatMessageDto> getMessagesBefore(String roomId, String beforeId, int limit) {
        Long beforeIdLong = parseCursor(beforeId);
        List<ChatMessageDto> messages = chatMessageRepository.findByRoomIdAndIdLessThanOrderByIdDesc(roomId, beforeIdLong,
                org.springframework.data.domain.PageRequest.of(0, limit))
                .stream()
                .map(entity -> ChatMessageDto.builder()
                        .id(entity.getId().toString())
                        .roomId(entity.getRoomId())
                        .sender(entity.getSender())
                        .senderIcon(entity.getSenderIcon())
                        .message(entity.getMessage())
                        .ipAddress(entity.getIpAddress())
                        .timestamp(entity.getTimestamp())
                        .isBlinded(entity.getIsBlinded())
                        .build())
                .collect(java.util.stream.Collectors.toList());
        java.util.Collections.reverse(messages);
        return messages;
    }

    /**
     * 무한 스크롤 커서를 파싱한다.
     * 커서는 클라이언트가 보내는 값이라 숫자가 아닐 수 있다.
     * 그대로 파싱하면 NumberFormatException이 500으로 나가므로 400으로 처리한다.
     */
    private Long parseCursor(String beforeId) {
        try {
            return Long.parseLong(beforeId);
        } catch (NumberFormatException e) {
            throw new InvalidRequestException("beforeId는 숫자여야 합니다: " + beforeId);
        }
    }

    @Transactional
    public void save(ChatMessageDto dto, String ipAddress) {
        if (dto.getMessage() == null || dto.getMessage().trim().isEmpty()) {
            log.warn("❌ 저장 거부: message가 null 또는 빈 문자열입니다. dto: {}", dto);
            return;
        }

        ChatMessage entity = ChatMessage.builder()
                .roomId(dto.getRoomId())
                .sender(dto.getSender())
                .senderIcon(dto.getSenderIcon())
                .message(dto.getMessage())
                .ipAddress(ipAddress)
                .build();
        
        ChatMessage saved = chatMessageRepository.save(entity);
        // 실시간으로 전송하는 값과 이후 이력 조회에 사용하는 값을 일치시킨다.
        dto.setId(saved.getId().toString());
        dto.setTimestamp(saved.getTimestamp());
        dto.setIsBlinded(saved.getIsBlinded());
        
        // 채팅 참여 추적
        trackChatParticipation(dto.getSender());
    }
    
    private void trackChatParticipation(String nickname) {
        if (nickname == null || nickname.equals("익명")) {
            return;
        }
        
        try {
            User user = userRepository.findByNickname(nickname).orElse(null);
            if (user == null) {
                return;
            }
            
            java.time.LocalDate today = java.time.LocalDate.now();
            ChatParticipation participation =
                chatParticipationRepository.findByUserAndParticipationDate(user, today)
                    .orElse(ChatParticipation.of(user, today));
            
            if (participation.getId() == null) {
                chatParticipationRepository.save(participation);
            } else {
                participation.incrementMessageCount();
                chatParticipationRepository.save(participation);
            }
            
            // 채팅 인증서 체크
            certificateService.checkAndIssueCertificates(user, 
                com.byeolnight.service.certificate.CertificateService.CertificateCheckType.CHAT_PARTICIPATE);
                
        } catch (Exception e) {
            log.error("채팅 참여 추적 실패: {}", e.getMessage());
        }
    }
}
