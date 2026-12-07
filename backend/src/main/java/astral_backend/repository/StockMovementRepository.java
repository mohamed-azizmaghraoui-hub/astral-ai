package astral_backend.repository;

import astral_backend.entity.StockMovement;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    boolean existsByStockId(Long stockId);

    @Query("select m from StockMovement m join fetch m.stock s left join fetch s.product left join fetch s.rawMaterial left join fetch m.createdBy "
            + "where s.id = :stockId order by m.movementDate desc, m.id desc")
    List<StockMovement> findByStock(@Param("stockId") Long stockId);

    @Query("select m from StockMovement m join fetch m.stock s left join fetch s.product left join fetch s.rawMaterial left join fetch m.createdBy "
            + "order by m.movementDate desc, m.id desc")
    List<StockMovement> findRecent(Pageable pageable);
}
