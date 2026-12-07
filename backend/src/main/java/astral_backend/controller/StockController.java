package astral_backend.controller;

import astral_backend.dto.StockDto;
import astral_backend.service.StockService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Consultation : tout utilisateur authentifié. Mouvements et seuils : STOCK_MANAGER ou ADMIN. */
@RestController
@RequestMapping("/api/stocks")
@RequiredArgsConstructor
public class StockController {

    private final StockService stockService;

    @GetMapping
    public List<StockDto.Response> list(@RequestParam(name = "type", required = false) String type,
                                        @RequestParam(name = "lowOnly", defaultValue = "false") boolean lowOnly) {
        return stockService.list(type, lowOnly);
    }

    @GetMapping("/low")
    public List<StockDto.Response> low() {
        return stockService.lowStocks();
    }

    @GetMapping("/{id}")
    public StockDto.Response get(@PathVariable("id") Long id) {
        return stockService.get(id);
    }

    @PutMapping("/{id}/settings")
    @PreAuthorize("hasAnyRole('ADMIN','STOCK_MANAGER')")
    public StockDto.Response updateSettings(@PathVariable("id") Long id, @Valid @RequestBody StockDto.SettingsRequest request) {
        return stockService.updateSettings(id, request);
    }

    @PostMapping("/movements")
    @PreAuthorize("hasAnyRole('ADMIN','STOCK_MANAGER')")
    public ResponseEntity<StockDto.MovementResult> recordMovement(@Valid @RequestBody StockDto.MovementRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(stockService.recordMovement(request));
    }

    @GetMapping("/movements")
    public List<StockDto.MovementResponse> movements(
            @RequestParam(name = "stockId", required = false) Long stockId,
            @RequestParam(name = "type", required = false) String type,
            @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "limit", required = false) Integer limit) {
        return stockService.movements(stockId, type, from, to, limit);
    }

    @GetMapping("/{id}/movements")
    public List<StockDto.MovementResponse> movementsOfStock(@PathVariable("id") Long id,
                                                            @RequestParam(name = "limit", required = false) Integer limit) {
        return stockService.movements(id, null, null, null, limit);
    }
}
