package astral_backend.controller;

import astral_backend.dto.ProductDto;
import astral_backend.service.ProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Lecture : tout utilisateur authentifié. Écriture : ADMIN. */
@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    @GetMapping
    public List<ProductDto.Response> list(@RequestParam(name = "search", required = false) String search,
                                          @RequestParam(name = "category", required = false) String category,
                                          @RequestParam(name = "active", required = false) Boolean active) {
        return productService.list(search, category, active);
    }

    @GetMapping("/{id}")
    public ProductDto.Response get(@PathVariable("id") Long id) {
        return productService.get(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ProductDto.Response> create(@Valid @RequestBody ProductDto.Request request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductDto.Response update(@PathVariable("id") Long id, @Valid @RequestBody ProductDto.Request request) {
        return productService.update(id, request);
    }

    /** Désactive le produit (l'historique est conservé). */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deactivate(@PathVariable("id") Long id) {
        productService.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductDto.Response activate(@PathVariable("id") Long id) {
        return productService.activate(id);
    }

    @GetMapping("/{id}/documents")
    public List<ProductDto.DocumentResponse> documents(@PathVariable("id") Long id) {
        return productService.documents(id);
    }

    @PostMapping("/{id}/documents")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ProductDto.DocumentResponse> addDocument(@PathVariable("id") Long id,
                                                                    @Valid @RequestBody ProductDto.DocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.addDocument(id, request));
    }

    @DeleteMapping("/{id}/documents/{documentId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteDocument(@PathVariable("id") Long id, @PathVariable("documentId") Long documentId) {
        productService.deleteDocument(id, documentId);
        return ResponseEntity.noContent().build();
    }
}
