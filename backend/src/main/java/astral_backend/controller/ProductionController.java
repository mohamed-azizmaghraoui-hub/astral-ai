package astral_backend.controller;

import astral_backend.dto.ProductionDto;
import astral_backend.entity.ProductionStatus;
import astral_backend.service.ProductionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Suivi de production : PRODUCTION_MANAGER et ADMIN. */
@RestController
@RequestMapping("/api/production")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN','PRODUCTION_MANAGER')")
public class ProductionController {

    private final ProductionService productionService;

    @GetMapping
    public List<ProductionDto.OrderResponse> list(@RequestParam(name = "status", required = false) ProductionStatus status) {
        return productionService.list(status);
    }

    @GetMapping("/{id}")
    public ProductionDto.OrderResponse get(@PathVariable("id") Long id) {
        return productionService.get(id);
    }

    @PostMapping
    public ResponseEntity<ProductionDto.OrderResponse> create(@Valid @RequestBody ProductionDto.CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productionService.create(request));
    }

    @PutMapping("/{id}")
    public ProductionDto.OrderResponse update(@PathVariable("id") Long id, @Valid @RequestBody ProductionDto.UpdateRequest request) {
        return productionService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public ProductionDto.OrderResponse changeStatus(@PathVariable("id") Long id, @Valid @RequestBody ProductionDto.StatusRequest request) {
        return productionService.changeStatus(id, request.status());
    }

    @PostMapping("/{id}/batches")
    public ResponseEntity<ProductionDto.OrderResponse> addBatch(@PathVariable("id") Long id,
                                                                @Valid @RequestBody ProductionDto.BatchRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productionService.addBatch(id, request));
    }

    @PostMapping("/batches/{batchId}/consumptions")
    public ResponseEntity<ProductionDto.OrderResponse> addConsumptions(@PathVariable("batchId") Long batchId,
                                                                       @Valid @RequestBody ProductionDto.ConsumptionsRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productionService.addConsumptions(batchId, request));
    }
}
