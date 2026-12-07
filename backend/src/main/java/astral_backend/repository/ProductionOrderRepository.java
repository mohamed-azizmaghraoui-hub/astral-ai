package astral_backend.repository;

import astral_backend.entity.ProductionOrder;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductionOrderRepository extends JpaRepository<ProductionOrder, Long> {

    boolean existsByProductId(Long productId);

    @Query("select o from ProductionOrder o join fetch o.product order by o.id desc")
    List<ProductionOrder> findAllWithProduct();

    @Query("select o from ProductionOrder o join fetch o.product order by o.id desc")
    List<ProductionOrder> findRecent(Pageable pageable);

    @Query("select o from ProductionOrder o join fetch o.product where o.id = :id")
    Optional<ProductionOrder> findByIdWithProduct(@Param("id") Long id);
}
