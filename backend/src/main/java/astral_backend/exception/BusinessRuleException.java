package astral_backend.exception;

import org.springframework.http.HttpStatus;

/** Violation d'une règle métier (doublon, stock insuffisant, transition de statut invalide...). */
public class BusinessRuleException extends RuntimeException {

    private final HttpStatus status;

    public BusinessRuleException(String message) {
        this(message, HttpStatus.CONFLICT);
    }

    public BusinessRuleException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
