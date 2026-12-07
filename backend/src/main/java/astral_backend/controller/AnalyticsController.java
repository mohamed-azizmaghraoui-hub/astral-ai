package astral_backend.controller;

import astral_backend.dto.AnalyticsDto;
import astral_backend.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

/** KPI du plan §7 : accessibles à tout utilisateur authentifié. */
@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    @GetMapping("/dashboard")
    public AnalyticsDto.Dashboard dashboard() {
        return analyticsService.dashboard();
    }

    @GetMapping("/stock")
    public AnalyticsDto.StockOverview stock() {
        return analyticsService.stockOverview();
    }

    @GetMapping("/production")
    public AnalyticsDto.ProductionAnalytics production(
            @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "productId", required = false) Long productId,
            @RequestParam(name = "category", required = false) String category) {
        return analyticsService.production(from, to, productId, category);
    }

    @GetMapping("/consumption")
    public AnalyticsDto.ConsumptionAnalytics consumption(
            @RequestParam(name = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return analyticsService.consumption(from, to);
    }
}
