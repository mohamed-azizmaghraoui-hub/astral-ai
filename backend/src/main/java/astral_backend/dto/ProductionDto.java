package astral_backend.dto;

import astral_backend.entity.MaterialConsumption;
import astral_backend.entity.ProductionBatch;
import astral_backend.entity.ProductionOrder;
import astral_backend.entity.ProductionStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

public final class ProductionDto {

    private ProductionDto() {
    }

    public record CreateRequest(
            @NotNull(message = "Le produit est obligatoire") Long productId,
            @NotNull(message = "La quantité planifiée est obligatoire")
            @Positive(message = "La quantité planifiée doit être strictement positive")
            BigDecimal plannedQuantity,
            LocalDate startDate,
            LocalDate endDate
    ) {
    }

    /** Modification possible uniquement tant que l'ordre est PLANNED. */
    public record UpdateRequest(
            @Positive(message = "La quantité planifiée doit être strictement positive")
            BigDecimal plannedQuantity,
            LocalDate startDate,
            LocalDate endDate
    ) {
    }

    public record StatusRequest(
            @NotNull(message = "Le statut est obligatoire") ProductionStatus status
    ) {
    }

    public record ConsumptionLine(
            @NotNull(message = "La matière première est obligatoire") Long rawMaterialId,
            @NotNull(message = "La quantité consommée est obligatoire")
            @Positive(message = "La quantité consommée doit être strictement positive")
            BigDecimal quantityConsumed
    ) {
    }

    public record ConsumptionsRequest(
            @NotEmpty(message = "Au moins une consommation est requise")
            @Valid
            List<ConsumptionLine> consumptions
    ) {
    }

    public record BatchRequest(
            @Size(max = 30) String batchNumber,
            @NotNull(message = "La quantité produite est obligatoire")
            @Positive(message = "La quantité produite doit être strictement positive")
            BigDecimal producedQuantity,
            LocalDate productionDate,
            @Valid List<ConsumptionLine> consumptions
    ) {
    }

    public record ConsumptionResponse(
            Long id,
            Long rawMaterialId,
            String rawMaterialReference,
            String rawMaterialName,
            String unit,
            BigDecimal quantityConsumed
    ) {
        public static ConsumptionResponse from(MaterialConsumption c) {
            return new ConsumptionResponse(c.getId(), c.getRawMaterial().getId(), c.getRawMaterial().getReference(),
                    c.getRawMaterial().getName(), c.getRawMaterial().getUnit(), c.getQuantityConsumed());
        }
    }

    public record BatchResponse(
            Long id,
            String batchNumber,
            BigDecimal producedQuantity,
            LocalDate productionDate,
            List<ConsumptionResponse> consumptions
    ) {
        public static BatchResponse from(ProductionBatch b, List<ConsumptionResponse> consumptions) {
            return new BatchResponse(b.getId(), b.getBatchNumber(), b.getProducedQuantity(), b.getProductionDate(), consumptions);
        }
    }

    public record OrderResponse(
            Long id,
            String orderNumber,
            Long productId,
            String productReference,
            String productName,
            String unit,
            BigDecimal plannedQuantity,
            BigDecimal producedQuantity,
            /** (produit / planifié) x 100, null si la quantité planifiée est nulle. */
            BigDecimal achievementRate,
            ProductionStatus status,
            LocalDate startDate,
            LocalDate endDate,
            int batchCount,
            List<BatchResponse> batches
    ) {
        public static OrderResponse from(ProductionOrder o, BigDecimal produced, int batchCount, List<BatchResponse> batches) {
            BigDecimal rate = null;
            if (o.getPlannedQuantity() != null && o.getPlannedQuantity().signum() > 0) {
                rate = produced.multiply(BigDecimal.valueOf(100))
                        .divide(o.getPlannedQuantity(), 2, RoundingMode.HALF_UP);
            }
            return new OrderResponse(o.getId(), o.getOrderNumber(), o.getProduct().getId(), o.getProduct().getReference(),
                    o.getProduct().getName(), o.getProduct().getUnit(), o.getPlannedQuantity(), produced, rate,
                    o.getStatus(), o.getStartDate(), o.getEndDate(), batchCount, batches);
        }
    }
}
