package astral_backend.dto;

import java.time.LocalDateTime;
import java.util.Map;

/** Format unique des erreurs renvoyées par l'API. */
public record ApiError(
        LocalDateTime timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
}
