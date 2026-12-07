package astral_backend.service;

import astral_backend.dto.AuditDto;
import astral_backend.entity.AuditLog;
import astral_backend.repository.AuditLogRepository;
import astral_backend.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Conserve les traces des opérations importantes (plan §4.7). */
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository repository;

    /** Journalise une opération au nom de l'utilisateur authentifié. */
    @Transactional
    public void log(String eventType, String entityType, Object entityId, String details) {
        logAs(CurrentUser.username(), eventType, entityType, entityId, details);
    }

    @Transactional
    public void logAs(String username, String eventType, String entityType, Object entityId, String details) {
        AuditLog entry = new AuditLog();
        entry.setUsername(username == null ? CurrentUser.SYSTEM : username);
        entry.setEventType(eventType);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId == null ? null : String.valueOf(entityId));
        entry.setDetails(details != null && details.length() > 500 ? details.substring(0, 500) : details);
        repository.save(entry);
    }

    @Transactional(readOnly = true)
    public List<AuditDto.Response> latest(int limit) {
        int size = Math.max(1, Math.min(limit, 500));
        return repository.findLatest(PageRequest.of(0, size)).stream().map(AuditDto.Response::from).toList();
    }
}
