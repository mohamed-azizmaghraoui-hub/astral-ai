package astral_backend.dto;

import astral_backend.entity.AuditLog;

import java.time.LocalDateTime;

public final class AuditDto {

    private AuditDto() {
    }

    public record Response(
            Long id,
            String username,
            String eventType,
            String entityType,
            String entityId,
            String details,
            LocalDateTime createdAt
    ) {
        public static Response from(AuditLog a) {
            return new Response(a.getId(), a.getUsername(), a.getEventType(), a.getEntityType(),
                    a.getEntityId(), a.getDetails(), a.getCreatedAt());
        }
    }
}
