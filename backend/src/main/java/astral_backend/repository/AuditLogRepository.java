package astral_backend.repository;

import astral_backend.entity.AuditLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    @Query("select a from AuditLog a order by a.createdAt desc, a.id desc")
    List<AuditLog> findLatest(Pageable pageable);
}
