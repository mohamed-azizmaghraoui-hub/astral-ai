package astral_backend.exception;

/** Le service IA (FastAPI / Ollama) est indisponible ou a répondu en erreur. */
public class AiServiceException extends RuntimeException {

    public AiServiceException(String message, Throwable cause) {
        super(message, cause);
    }

    public AiServiceException(String message) {
        super(message);
    }
}
