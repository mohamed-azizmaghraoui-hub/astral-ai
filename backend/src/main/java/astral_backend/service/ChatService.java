package astral_backend.service;

import astral_backend.ai.AiClient;
import astral_backend.ai.AiPayloads;
import astral_backend.dto.ChatDto;
import astral_backend.entity.ChatConversation;
import astral_backend.entity.ChatMessage;
import astral_backend.entity.Sender;
import astral_backend.entity.User;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.ChatConversationRepository;
import astral_backend.repository.ChatMessageRepository;
import astral_backend.repository.UserRepository;
import astral_backend.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Chaîne backend -> IA (plan §3.2) : vérification de l'identité (déjà faite par Spring Security),
 * historisation des messages, appel du service FastAPI et gestion des erreurs.
 * L'appel HTTP n'est volontairement pas inclus dans une transaction de base de données.
 */
@Service
@RequiredArgsConstructor
public class ChatService {

    private static final int HISTORY_LIMIT = 10;
    private static final int TITLE_LIMIT = 60;

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final AiClient aiClient;
    private final AuditService auditService;

    public ChatDto.AskResponse ask(ChatDto.AskRequest request) {
        User user = currentUser();
        ChatConversation conversation = resolveConversation(user, request);

        List<ChatMessage> previous = messageRepository.findByConversationIdOrderBySentAtAscIdAsc(conversation.getId());
        List<AiPayloads.HistoryItem> history = previous.stream()
                .skip(Math.max(0, previous.size() - HISTORY_LIMIT))
                .map(m -> new AiPayloads.HistoryItem(m.getSender().name(), m.getContent()))
                .toList();

        saveMessage(conversation, Sender.USER, request.message().trim());

        AiPayloads.ChatRequest payload = new AiPayloads.ChatRequest(
                conversation.getId(),
                request.message().trim(),
                new AiPayloads.UserInfo(user.getUsername(), user.getRole().name()),
                history);
        // En cas d'échec, AiServiceException est transformée en HTTP 503 par le GlobalExceptionHandler.
        AiPayloads.ChatResult result = aiClient.chat(payload, CurrentUser.token());

        ChatMessage answer = saveMessage(conversation, Sender.ASSISTANT, result.answer());
        auditService.log("AI_QUESTION", "ChatConversation", conversation.getId(),
                "intent=" + (result.intent() == null ? "?" : result.intent()));
        return new ChatDto.AskResponse(conversation.getId(), answer.getId(), answer.getContent(), result.intent(),
                result.sources() == null ? List.of() : result.sources(), answer.getSentAt());
    }

    @Transactional(readOnly = true)
    public List<ChatDto.ConversationSummary> conversations() {
        User user = currentUser();
        return conversationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId()).stream()
                .map(c -> ChatDto.ConversationSummary.of(c, titleOf(
                        messageRepository.findFirstByConversationIdOrderBySentAtAscIdAsc(c.getId()).orElse(null))))
                .toList();
    }

    /** Une conversation n'est consultable que par son propriétaire. */
    @Transactional(readOnly = true)
    public ChatDto.ConversationDetail conversation(Long id) {
        User user = currentUser();
        ChatConversation conversation = conversationRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> ResourceNotFoundException.of("Conversation", id));
        List<ChatMessage> messages = messageRepository.findByConversationIdOrderBySentAtAscIdAsc(id);
        return new ChatDto.ConversationDetail(conversation.getId(),
                titleOf(messages.isEmpty() ? null : messages.get(0)),
                conversation.getCreatedAt(),
                messages.stream().map(ChatDto.MessageResponse::from).toList());
    }

    public ChatDto.AiHealth health() {
        return new ChatDto.AiHealth("UP", aiClient.isAvailable() ? "UP" : "DOWN");
    }

    // ------------------------------------------------------------------ utilitaires

    private User currentUser() {
        String username = CurrentUser.username();
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable : " + username));
    }

    private ChatConversation resolveConversation(User user, ChatDto.AskRequest request) {
        if (request.conversationId() != null) {
            return conversationRepository.findByIdAndUserId(request.conversationId(), user.getId())
                    .orElseThrow(() -> ResourceNotFoundException.of("Conversation", request.conversationId()));
        }
        ChatConversation conversation = new ChatConversation();
        conversation.setUser(user);
        return conversationRepository.save(conversation);
    }

    private ChatMessage saveMessage(ChatConversation conversation, Sender sender, String content) {
        ChatMessage message = new ChatMessage();
        message.setConversation(conversation);
        message.setSender(sender);
        message.setContent(content);
        return messageRepository.save(message);
    }

    private static String titleOf(ChatMessage firstMessage) {
        if (firstMessage == null) {
            return "Conversation";
        }
        String text = firstMessage.getContent().trim();
        return text.length() > TITLE_LIMIT ? text.substring(0, TITLE_LIMIT) + "..." : text;
    }
}
