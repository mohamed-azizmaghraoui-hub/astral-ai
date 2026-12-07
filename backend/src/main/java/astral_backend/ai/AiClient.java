package astral_backend.ai;

import astral_backend.exception.AiServiceException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Client HTTP du service IA (FastAPI). Spring Boot reste le seul point d'entrée du frontend :
 * React n'appelle jamais FastAPI ni Ollama directement.
 */
@Component
public class AiClient {

    private final RestClient restClient;
    private final String apiKey;

    public AiClient(@Value("${astral.ai.base-url:http://localhost:8000}") String baseUrl,
                    @Value("${astral.ai.api-key:}") String apiKey,
                    @Value("${astral.ai.connect-timeout-seconds:3}") long connectTimeoutSeconds,
                    @Value("${astral.ai.read-timeout-seconds:120}") long readTimeoutSeconds) {
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(connectTimeoutSeconds))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(readTimeoutSeconds));
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        this.apiKey = apiKey;
    }

    public AiPayloads.ChatResult chat(AiPayloads.ChatRequest request, String bearerToken) {
        try {
            AiPayloads.ChatResult result = restClient.post()
                    .uri("/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .headers(h -> {
                        if (bearerToken != null && !bearerToken.isBlank()) {
                            h.setBearerAuth(bearerToken);
                        }
                        if (apiKey != null && !apiKey.isBlank()) {
                            h.set("X-Internal-Key", apiKey);
                        }
                    })
                    .body(request)
                    .retrieve()
                    .body(AiPayloads.ChatResult.class);
            if (result == null || result.answer() == null || result.answer().isBlank()) {
                throw new AiServiceException("Le service IA a renvoyé une réponse vide");
            }
            return result;
        } catch (RestClientException e) {
            throw new AiServiceException("Le service d'assistance IA est momentanément indisponible", e);
        }
    }

    /** true si FastAPI répond sur /health. */
    public boolean isAvailable() {
        try {
            restClient.get().uri("/health").retrieve().toBodilessEntity();
            return true;
        } catch (RestClientException e) {
            return false;
        }
    }
}
