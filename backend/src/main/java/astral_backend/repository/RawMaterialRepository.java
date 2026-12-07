package astral_backend.repository;

import astral_backend.entity.RawMaterial;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RawMaterialRepository extends JpaRepository<RawMaterial, Long> {

    Optional<RawMaterial> findByReference(String reference);

    boolean existsByReference(String reference);
}
