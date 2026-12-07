package astral_backend.controller;

import astral_backend.dto.ChatDto;
import astral_backend.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Astral AI Assistant. L'accès est restreint aux rôles de astral.ai.allowed-roles
 * (voir SecurityConfig) : le frontend ne parle qu'à Spring Boot, jamais à FastAPI ni à Ollama.
 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping("/chat")
    public ChatDto.AskResponse chat(@Valid @RequestBody ChatDto.AskRequest request) {
        return chatService.ask(request);
    }

    @GetMapping("/conversations")
    public List<ChatDto.ConversationSummary> conversations() {
        return chatService.conversations();
    }

    @GetMapping("/conversations/{id}")
    public ChatDto.ConversationDetail conversation(@PathVariable("id") Long id) {
        return chatService.conversation(id);
    }

    @GetMapping("/health")
    public ChatDto.AiHealth health() {
        return chatService.health();
    }
}
