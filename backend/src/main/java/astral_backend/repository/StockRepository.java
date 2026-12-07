package astral_backend.repository;

import astral_backend.entity.Stock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StockRepository extends JpaRepository<Stock, Long> {

    Optional<Stock> findByProductId(Long productId);

    Optional<Stock> findByRawMaterialId(Long rawMaterialId);

    @Query("select s from Stock s left join fetch s.product left join fetch s.rawMaterial")
    List<Stock> findAllWithItems();

    @Query("select s from Stock s left join fetch s.product left join fetch s.rawMaterial where s.id = :id")
    Optional<Stock> findByIdWithItems(@Param("id") Long id);

    /** Verrou pessimiste : sérialise les mises à jour concurrentes d'un même stock. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Stock s where s.id = :id")
    Optional<Stock> findByIdForUpdate(@Param("id") Long id);
}
