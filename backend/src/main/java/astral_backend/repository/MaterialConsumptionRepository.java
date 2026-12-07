package astral_backend.repository;

import astral_backend.entity.MaterialConsumption;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MaterialConsumptionRepository extends JpaRepository<MaterialConsumption, Long> {

    boolean existsByRawMaterialId(Long rawMaterialId);

    /** La table impose UNIQUE (batch_id, raw_material_id) : une matière n'apparait qu'une fois par lot. */
    Optional<MaterialConsumption> findByBatchIdAndRawMaterialId(Long batchId, Long rawMaterialId);

    @Query("select c from MaterialConsumption c join fetch c.batch b join fetch c.rawMaterial where b.productionOrder.id = :orderId order by c.id asc")
    List<MaterialConsumption> findByOrder(@Param("orderId") Long orderId);

    @Query("select c from MaterialConsumption c join fetch c.batch b join fetch c.rawMaterial where b.id = :batchId order by c.id asc")
    List<MaterialConsumption> findByBatch(@Param("batchId") Long batchId);

    @Query("select c from MaterialConsumption c join fetch c.batch b join fetch c.rawMaterial")
    List<MaterialConsumption> findAllWithBatchAndMaterial();
}
