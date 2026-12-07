package astral_backend.service;

import astral_backend.dto.ProductDto;
import astral_backend.entity.Product;
import astral_backend.entity.ProductDocument;
import astral_backend.exception.BusinessRuleException;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.ProductDocumentRepository;
import astral_backend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductDocumentRepository documentRepository;
    private final StockService stockService;
    private final AuditService auditService;

    public List<ProductDto.Response> list(String search, String category, Boolean active) {
        String needle = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return productRepository.findAll().stream()
                .filter(p -> active == null || p.isActive() == active)
                .filter(p -> category == null || category.isBlank() || category.trim().equalsIgnoreCase(p.getCategory()))
                .filter(p -> needle.isEmpty()
                        || p.getReference().toLowerCase(Locale.ROOT).contains(needle)
                        || p.getName().toLowerCase(Locale.ROOT).contains(needle))
                .sorted(Comparator.comparing(Product::getReference))
                .map(ProductDto.Response::from)
                .toList();
    }

    public ProductDto.Response get(Long id) {
        return ProductDto.Response.from(find(id));
    }

    @Transactional
    public ProductDto.Response create(ProductDto.Request request) {
        String reference = normalizeReference(request.reference());
        if (productRepository.existsByReference(reference)) {
            throw new BusinessRuleException("La référence produit " + reference + " existe déjà");
        }
        Product product = new Product();
        apply(product, request, reference);
        product.setActive(true);
        Product saved = productRepository.save(product);
        stockService.createForProduct(saved); // un produit possède toujours un stock (quantité 0 au départ)
        auditService.log("PRODUCT_CREATED", "Product", saved.getId(), saved.getReference() + " - " + saved.getName());
        return ProductDto.Response.from(saved);
    }

    @Transactional
    public ProductDto.Response update(Long id, ProductDto.Request request) {
        Product product = find(id);
        String reference = normalizeReference(request.reference());
        if (!reference.equals(product.getReference()) && productRepository.existsByReference(reference)) {
            throw new BusinessRuleException("La référence produit " + reference + " existe déjà");
        }
        apply(product, request, reference);
        Product saved = productRepository.save(product);
        auditService.log("PRODUCT_UPDATED", "Product", id, saved.getReference());
        return ProductDto.Response.from(saved);
    }

    /** DELETE /api/products/{id} : désactivation (l'historique de stock et de production est conservé). */
    @Transactional
    public void deactivate(Long id) {
        Product product = find(id);
        product.setActive(false);
        productRepository.save(product);
        auditService.log("PRODUCT_DEACTIVATED", "Product", id, product.getReference());
    }

    @Transactional
    public ProductDto.Response activate(Long id) {
        Product product = find(id);
        product.setActive(true);
        Product saved = productRepository.save(product);
        auditService.log("PRODUCT_ACTIVATED", "Product", id, saved.getReference());
        return ProductDto.Response.from(saved);
    }

    // ------------------------------------------------------------------ documents techniques

    public List<ProductDto.DocumentResponse> documents(Long productId) {
        find(productId);
        return documentRepository.findByProductIdOrderByIdAsc(productId).stream()
                .map(ProductDto.DocumentResponse::from)
                .toList();
    }

    @Transactional
    public ProductDto.DocumentResponse addDocument(Long productId, ProductDto.DocumentRequest request) {
        Product product = find(productId);
        ProductDocument doc = new ProductDocument();
        doc.setProduct(product);
        doc.setTitle(request.title().trim());
        doc.setFilePath(request.filePath().trim());
        doc.setDocumentType(request.documentType());
        ProductDocument saved = documentRepository.save(doc);
        auditService.log("PRODUCT_DOCUMENT_ADDED", "ProductDocument", saved.getId(), product.getReference() + " : " + saved.getTitle());
        return ProductDto.DocumentResponse.from(saved);
    }

    @Transactional
    public void deleteDocument(Long productId, Long documentId) {
        ProductDocument doc = documentRepository.findById(documentId)
                .orElseThrow(() -> ResourceNotFoundException.of("Document", documentId));
        if (!doc.getProduct().getId().equals(productId)) {
            throw new ResourceNotFoundException("Ce document n'appartient pas au produit " + productId);
        }
        documentRepository.delete(doc);
        auditService.log("PRODUCT_DOCUMENT_DELETED", "ProductDocument", documentId, doc.getTitle());
    }

    // ------------------------------------------------------------------ utilitaires

    private Product find(Long id) {
        return productRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Produit", id));
    }

    private static String normalizeReference(String reference) {
        return reference.trim().toUpperCase(Locale.ROOT);
    }

    private static void apply(Product product, ProductDto.Request r, String reference) {
        product.setReference(reference);
        product.setName(r.name().trim());
        product.setCategory(r.category() == null || r.category().isBlank() ? null : r.category().trim());
        product.setDescription(r.description() == null || r.description().isBlank() ? null : r.description().trim());
        product.setUnit(r.unit().trim());
    }
}
