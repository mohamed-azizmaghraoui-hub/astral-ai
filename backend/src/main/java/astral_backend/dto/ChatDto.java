package astral_backend.dto;

import astral_backend.entity.ChatConversation;
import astral_backend.entity.ChatMessage;
import astral_backend.entity.Sender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class ChatDto {

    private ChatDto() {
    }

    public record AskRequest(
            @NotBlank(message = "La question est obligatoire")
            @Size(max = 2000, message = "La question ne doit pas dépasser 2000 caractères")
            String message,
            /** Null pour démarrer une nouvelle conversation. */
            Long conversationId
    ) {
    }

    public record AskResponse(
            Long conversationId,
            Long messageId,
            String answer,
            String intent,
            List<String> sources,
            LocalDateTime answeredAt
    ) {
    }

    public record MessageResponse(
            Long id,
            Sender sender,
            String content,
            LocalDateTime sentAt
    ) {
        public static MessageResponse from(ChatMessage m) {
            return new MessageResponse(m.getId(), m.getSender(), m.getContent(), m.getSentAt());
        }
    }

    public record ConversationSummary(Long id, String title, LocalDateTime createdAt) {
        /** Le titre est déduit de la première question (la table chat_conversations n'a pas de colonne title). */
        public static ConversationSummary of(ChatConversation c, String title) {
            return new ConversationSummary(c.getId(), title, c.getCreatedAt());
        }
    }

    public record ConversationDetail(Long id, String title, LocalDateTime createdAt, List<MessageResponse> messages) {
    }

    public record AiHealth(String backend, String aiService) {
    }
}
