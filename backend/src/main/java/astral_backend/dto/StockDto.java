package astral_backend.dto;

import astral_backend.entity.MovementType;
import astral_backend.entity.Stock;
import astral_backend.entity.StockMovement;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class StockDto {

    private StockDto() {
    }

    public record Response(
            Long id,
            String itemType,
            Long itemId,
            String reference,
            String name,
            String category,
            String unit,
            BigDecimal quantity,
            BigDecimal minimumQuantity,
            String location,
            boolean lowStock
    ) {
        public static Response from(Stock s) {
            return new Response(s.getId(), s.getItemType(), s.getItemId(), s.getItemReference(), s.getItemName(),
                    s.getItemCategory(), s.getItemUnit(), s.getQuantity(), s.getMinimumQuantity(),
                    s.getLocation(), s.isLow());
        }
    }

    public record SettingsRequest(
            @NotNull(message = "Le seuil minimum est obligatoire")
            @PositiveOrZero(message = "Le seuil minimum ne peut pas être négatif")
            BigDecimal minimumQuantity,
            @Size(max = 100) String location
    ) {
    }

    public record MovementRequest(
            @NotNull(message = "Le stock est obligatoire") Long stockId,
            @NotNull(message = "Le type de mouvement est obligatoire (IN ou OUT)") MovementType movementType,
            @NotNull(message = "La quantité est obligatoire")
            @Positive(message = "La quantité doit être strictement positive")
            BigDecimal quantity,
            @Size(max = 255) String description
    ) {
    }

    public record MovementResponse(
            Long id,
            Long stockId,
            String itemType,
            String reference,
            String name,
            String unit,
            MovementType movementType,
            BigDecimal quantity,
            LocalDateTime movementDate,
            String description,
            String performedBy
    ) {
        public static MovementResponse from(StockMovement m) {
            Stock s = m.getStock();
            return new MovementResponse(m.getId(), s.getId(), s.getItemType(), s.getItemReference(), s.getItemName(),
                    s.getItemUnit(), m.getMovementType(), m.getQuantity(), m.getMovementDate(),
                    m.getDescription(), m.getCreatedBy() == null ? null : m.getCreatedBy().getUsername());
        }
    }

    /** Résultat d'un mouvement : le mouvement créé et le stock mis à jour. */
    public record MovementResult(MovementResponse movement, Response stock) {
    }
}
