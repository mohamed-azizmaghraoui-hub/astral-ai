package astral_backend.service;

import astral_backend.dto.StockDto;
import astral_backend.entity.MovementType;
import astral_backend.entity.Product;
import astral_backend.entity.RawMaterial;
import astral_backend.entity.Stock;
import astral_backend.entity.StockMovement;
import astral_backend.entity.User;
import astral_backend.exception.BusinessRuleException;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.StockMovementRepository;
import astral_backend.repository.StockRepository;
import astral_backend.repository.UserRepository;
import astral_backend.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

/**
 * Règles de stock : quantité jamais négative, mouvement strictement positif de type IN/OUT,
 * sortie refusée si le stock est insuffisant, mouvement + mise à jour du stock dans une même transaction.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StockService {

    public static final String DEFAULT_LOCATION = "Entrepôt principal";
    private static final int MAX_MOVEMENTS = 500;

    private final StockRepository stockRepository;
    private final StockMovementRepository movementRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    // ------------------------------------------------------------------ consultation

    public List<StockDto.Response> list(String type, boolean lowOnly) {
        String normalized = normalizeType(type);
        return stockRepository.findAllWithItems().stream()
                .filter(s -> normalized == null || s.getItemType().equals(normalized))
                .filter(s -> !lowOnly || s.isLow())
                .sorted(Comparator.comparing(Stock::getItemType).thenComparing(Stock::getItemReference))
                .map(StockDto.Response::from)
                .toList();
    }

    public List<StockDto.Response> lowStocks() {
        return list(null, true);
    }

    public StockDto.Response get(Long id) {
        return StockDto.Response.from(stockRepository.findByIdWithItems(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Stock", id)));
    }

    public List<StockDto.MovementResponse> movements(Long stockId, String type, LocalDate from, LocalDate to, Integer limit) {
        int max = limit == null ? 100 : Math.max(1, Math.min(limit, MAX_MOVEMENTS));
        List<StockMovement> source;
        if (stockId != null) {
            if (!stockRepository.existsById(stockId)) {
                throw ResourceNotFoundException.of("Stock", stockId);
            }
            source = movementRepository.findByStock(stockId);
        } else {
            source = movementRepository.findRecent(PageRequest.of(0, MAX_MOVEMENTS));
        }
        MovementType movementType = parseMovementType(type);
        LocalDateTime start = from == null ? null : from.atStartOfDay();
        LocalDateTime end = to == null ? null : to.plusDays(1).atStartOfDay();
        return source.stream()
                .filter(m -> movementType == null || m.getMovementType() == movementType)
                .filter(m -> start == null || !m.getMovementDate().isBefore(start))
                .filter(m -> end == null || m.getMovementDate().isBefore(end))
                .limit(max)
                .map(StockDto.MovementResponse::from)
                .toList();
    }

    // ------------------------------------------------------------------ paramétrage

    @Transactional
    public StockDto.Response updateSettings(Long id, StockDto.SettingsRequest request) {
        Stock stock = stockRepository.findByIdWithItems(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Stock", id));
        stock.setMinimumQuantity(scale(request.minimumQuantity()));
        if (request.location() != null && !request.location().isBlank()) {
            stock.setLocation(request.location().trim());
        }
        Stock saved = stockRepository.save(stock);
        auditService.log("STOCK_SETTINGS_UPDATED", "Stock", id,
                saved.getItemReference() + " : seuil minimum = " + saved.getMinimumQuantity());
        return StockDto.Response.from(saved);
    }

    // ------------------------------------------------------------------ création automatique

    @Transactional
    public Stock createForProduct(Product product) {
        Stock stock = new Stock();
        stock.setProduct(product);
        stock.setLocation(DEFAULT_LOCATION);
        return stockRepository.save(stock);
    }

    @Transactional
    public Stock createForRawMaterial(RawMaterial material) {
        Stock stock = new Stock();
        stock.setRawMaterial(material);
        stock.setLocation(DEFAULT_LOCATION);
        return stockRepository.save(stock);
    }

    @Transactional
    public Stock getOrCreateForProduct(Product product) {
        return stockRepository.findByProductId(product.getId()).orElseGet(() -> createForProduct(product));
    }

    @Transactional
    public Stock getOrCreateForRawMaterial(RawMaterial material) {
        return stockRepository.findByRawMaterialId(material.getId()).orElseGet(() -> createForRawMaterial(material));
    }

    // ------------------------------------------------------------------ mouvements

    /** Enregistre une entrée ou une sortie (API POST /api/stocks/movements). */
    @Transactional
    public StockDto.MovementResult recordMovement(StockDto.MovementRequest request) {
        Stock stock = lock(request.stockId());
        StockMovement movement = applyMovement(stock, request.movementType(), request.quantity(),
                request.description(), LocalDateTime.now());
        auditService.log("STOCK_MOVEMENT", "Stock", stock.getId(),
                request.movementType() + " " + movement.getQuantity() + " " + stock.getItemUnit() + " de " + stock.getItemReference());
        return new StockDto.MovementResult(StockDto.MovementResponse.from(movement), StockDto.Response.from(stock));
    }

    /** Verrouille la ligne de stock pour la durée de la transaction courante. */
    @Transactional
    public Stock lock(Long stockId) {
        Stock stock = stockRepository.findByIdForUpdate(stockId)
                .orElseThrow(() -> ResourceNotFoundException.of("Stock", stockId));
        // Charge produit / matière dans la session (accès lazy ensuite).
        stock.getItemReference();
        return stock;
    }

    /**
     * Applique un mouvement sur un stock déjà verrouillé. Utilisé aussi par le suivi de production.
     * Doit s'exécuter dans la transaction de l'appelant : tout est annulé si une règle échoue.
     */
    @Transactional
    public StockMovement applyMovement(Stock stock, MovementType type, BigDecimal quantity,
                                       String description, LocalDateTime when) {
        if (type == null) {
            throw new BusinessRuleException("Le type de mouvement doit être IN ou OUT", HttpStatus.BAD_REQUEST);
        }
        BigDecimal qty = scale(quantity);
        if (qty.signum() <= 0) {
            throw new BusinessRuleException("La quantité doit être strictement positive", HttpStatus.BAD_REQUEST);
        }
        if (type == MovementType.OUT) {
            if (stock.getQuantity().compareTo(qty) < 0) {
                throw new BusinessRuleException("Stock insuffisant pour " + stock.getItemReference()
                        + " : disponible " + stock.getQuantity().stripTrailingZeros().toPlainString()
                        + " " + stock.getItemUnit() + ", demandé " + qty.stripTrailingZeros().toPlainString()
                        + " " + stock.getItemUnit());
            }
            stock.setQuantity(stock.getQuantity().subtract(qty));
        } else {
            stock.setQuantity(stock.getQuantity().add(qty));
        }
        stockRepository.save(stock);

        StockMovement movement = new StockMovement();
        movement.setStock(stock);
        movement.setMovementType(type);
        movement.setQuantity(qty);
        movement.setMovementDate(when == null ? LocalDateTime.now() : when);
        movement.setDescription(description);
        movement.setCreatedBy(currentUserEntity());
        return movementRepository.save(movement);
    }

    // ------------------------------------------------------------------ utilitaires

    private User currentUserEntity() {
        String username = CurrentUser.username();
        if (CurrentUser.SYSTEM.equals(username)) {
            return null;
        }
        return userRepository.findByUsername(username).orElse(null);
    }

    private static BigDecimal scale(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(3, RoundingMode.HALF_UP);
    }

    private static String normalizeType(String type) {
        if (type == null || type.isBlank()) {
            return null;
        }
        String t = type.trim().toUpperCase();
        if (!t.equals(Stock.TYPE_PRODUCT) && !t.equals(Stock.TYPE_RAW_MATERIAL)) {
            throw new BusinessRuleException("type doit valoir PRODUCT ou RAW_MATERIAL", HttpStatus.BAD_REQUEST);
        }
        return t;
    }

    private static MovementType parseMovementType(String type) {
        if (type == null || type.isBlank()) {
            return null;
        }
        try {
            return MovementType.valueOf(type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessRuleException("type doit valoir IN ou OUT", HttpStatus.BAD_REQUEST);
        }
    }
}
