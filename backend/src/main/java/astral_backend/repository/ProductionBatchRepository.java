package astral_backend.repository;

import astral_backend.entity.ProductionBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductionBatchRepository extends JpaRepository<ProductionBatch, Long> {

    boolean existsByBatchNumber(String batchNumber);

    long countByProductionOrderId(Long orderId);

    @Query("select b from ProductionBatch b join fetch b.productionOrder o join fetch o.product")
    List<ProductionBatch> findAllWithOrderAndProduct();

    @Query("select b from ProductionBatch b join fetch b.productionOrder o join fetch o.product where b.id = :id")
    Optional<ProductionBatch> findByIdWithOrder(@Param("id") Long id);

    @Query("select b from ProductionBatch b where b.productionOrder.id = :orderId order by b.id asc")
    List<ProductionBatch> findByOrder(@Param("orderId") Long orderId);
}
