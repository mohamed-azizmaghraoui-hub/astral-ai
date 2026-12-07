package astral_backend.ai;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/**
 * Contrat d'échange avec le service IA Python/FastAPI (POST {astral.ai.base-url}/chat).
 */
public final class AiPayloads {

    private AiPayloads() {
    }

    public record UserInfo(String username, String role) {
    }

    public record HistoryItem(String sender, String content) {
    }

    /** Requête envoyée à FastAPI. Le JWT de l'utilisateur est transmis en en-tête Authorization. */
    public record ChatRequest(
            Long conversationId,
            String message,
            UserInfo user,
            List<HistoryItem> history
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatResult(
            String answer,
            String intent,
            List<String> sources
    ) {
    }
}
