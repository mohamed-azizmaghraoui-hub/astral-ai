package astral_backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Indicateurs BI (plan §7), calculés par des services métier déterministes. */
public final class AnalyticsDto {

    private AnalyticsDto() {
    }

    /** Stock total regroupé par type (PRODUCT / RAW_MATERIAL) et par unité : on n'additionne jamais des unités différentes. */
    public record StockTotal(String itemType, String unit, BigDecimal totalQuantity, int itemCount) {
    }

    public record CategoryStock(String category, String unit, BigDecimal totalQuantity, int itemCount) {
    }

    public record StockOverview(
            List<StockTotal> totalsByUnit,
            List<CategoryStock> productsByCategory,
            int lowStockCount,
            List<StockDto.Response> lowStock
    ) {
    }

    public record ProductQuantity(
            Long productId,
            String reference,
            String name,
            String category,
            String unit,
            BigDecimal quantity
    ) {
    }

    public record MonthQuantity(String month, BigDecimal quantity, BigDecimal variationPercent) {
    }

    public record ProductionAnalytics(
            LocalDate from,
            LocalDate to,
            BigDecimal totalProduced,
            List<ProductQuantity> byProduct,
            List<MonthQuantity> monthly,
            /** Ordres non annulés dont la date de début est dans la période. */
            BigDecimal plannedQuantity,
            BigDecimal producedOnPlannedOrders,
            BigDecimal achievementRate
    ) {
    }

    public record MaterialQuantity(
            Long materialId,
            String reference,
            String name,
            String unit,
            BigDecimal quantity
    ) {
    }

    public record MonthMaterialQuantity(
            String month,
            Long materialId,
            String reference,
            String name,
            String unit,
            BigDecimal quantity
    ) {
    }

    public record ConsumptionAnalytics(
            LocalDate from,
            LocalDate to,
            List<MaterialQuantity> byMaterial,
            List<MonthMaterialQuantity> monthly,
            MaterialQuantity topMaterial
    ) {
    }

    public record Dashboard(
            StockOverview stock,
            BigDecimal productionThisMonth,
            BigDecimal productionPreviousMonth,
            BigDecimal productionVariationPercent,
            BigDecimal achievementRateThisMonth,
            MaterialQuantity topConsumedMaterialThisMonth,
            List<StockDto.MovementResponse> recentMovements,
            List<ProductionDto.OrderResponse> recentOrders,
            LocalDateTime generatedAt
    ) {
    }
}
