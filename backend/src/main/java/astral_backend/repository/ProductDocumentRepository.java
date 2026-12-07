package astral_backend.repository;

import astral_backend.entity.ProductDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductDocumentRepository extends JpaRepository<ProductDocument, Long> {

    List<ProductDocument> findByProductIdOrderByIdAsc(Long productId);
}
