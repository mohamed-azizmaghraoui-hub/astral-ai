package astral_backend.repository;

import astral_backend.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByConversationIdOrderBySentAtAscIdAsc(Long conversationId);

    Optional<ChatMessage> findFirstByConversationIdOrderBySentAtAscIdAsc(Long conversationId);
}
