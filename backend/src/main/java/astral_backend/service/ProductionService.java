package astral_backend.service;

import astral_backend.dto.ProductionDto;
import astral_backend.entity.MaterialConsumption;
import astral_backend.entity.MovementType;
import astral_backend.entity.Product;
import astral_backend.entity.ProductionBatch;
import astral_backend.entity.ProductionOrder;
import astral_backend.entity.ProductionStatus;
import astral_backend.entity.RawMaterial;
import astral_backend.entity.Stock;
import astral_backend.exception.BusinessRuleException;
import astral_backend.exception.ResourceNotFoundException;
import astral_backend.repository.MaterialConsumptionRepository;
import astral_backend.repository.ProductRepository;
import astral_backend.repository.ProductionBatchRepository;
import astral_backend.repository.ProductionOrderRepository;
import astral_backend.repository.RawMaterialRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Suivi de production (plan §4.4) :
 * ordres PLANNED -> IN_PROGRESS -> COMPLETED (ou CANCELLED), lots produits, consommations de matières.
 * Un lot augmente le stock du produit fini ; chaque consommation diminue le stock de la matière,
 * le tout dans une seule transaction (échec = annulation complète).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductionService {

    private static final Map<ProductionStatus, Set<ProductionStatus>> TRANSITIONS = Map.of(
            ProductionStatus.PLANNED, EnumSet.of(ProductionStatus.IN_PROGRESS, ProductionStatus.CANCELLED),
            ProductionStatus.IN_PROGRESS, EnumSet.of(ProductionStatus.COMPLETED, ProductionStatus.CANCELLED),
            ProductionStatus.COMPLETED, EnumSet.noneOf(ProductionStatus.class),
            ProductionStatus.CANCELLED, EnumSet.noneOf(ProductionStatus.class));

    private final ProductionOrderRepository orderRepository;
    private final ProductionBatchRepository batchRepository;
    private final MaterialConsumptionRepository consumptionRepository;
    private final ProductRepository productRepository;
    private final RawMaterialRepository rawMaterialRepository;
    private final StockService stockService;
    private final AuditService auditService;

    // ------------------------------------------------------------------ consultation

    public List<ProductionDto.OrderResponse> list(ProductionStatus status) {
        return summaries(orderRepository.findAllWithProduct().stream()
                .filter(o -> status == null || o.getStatus() == status)
                .toList());
    }

    public List<ProductionDto.OrderResponse> recent(int limit) {
        return summaries(orderRepository.findRecent(PageRequest.of(0, Math.max(1, limit))));
    }

    public ProductionDto.OrderResponse get(Long id) {
        return detail(findOrder(id));
    }

    // ------------------------------------------------------------------ ordres

    @Transactional
    public ProductionDto.OrderResponse create(ProductionDto.CreateRequest request) {
        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> ResourceNotFoundException.of("Produit", request.productId()));
        if (!product.isActive()) {
            throw new BusinessRuleException("Le produit " + product.getReference() + " est désactivé");
        }
        LocalDate start = request.startDate() == null ? LocalDate.now() : request.startDate();
        checkDates(start, request.endDate());

        ProductionOrder order = new ProductionOrder();
        order.setOrderNumber(tempNumber());
        order.setProduct(product);
        order.setPlannedQuantity(scale(request.plannedQuantity()));
        order.setStatus(ProductionStatus.PLANNED);
        order.setStartDate(start);
        order.setEndDate(request.endDate());
        ProductionOrder saved = orderRepository.saveAndFlush(order);
        saved.setOrderNumber(String.format("AST-ORD-%d-%03d", start.getYear(), saved.getId()));
        auditService.log("PRODUCTION_ORDER_CREATED", "ProductionOrder", saved.getId(),
                saved.getOrderNumber() + " : " + saved.getPlannedQuantity() + " " + product.getUnit() + " de " + product.getReference());
        return detail(saved);
    }

    @Transactional
    public ProductionDto.OrderResponse update(Long id, ProductionDto.UpdateRequest request) {
        ProductionOrder order = findOrder(id);
        if (order.getStatus() != ProductionStatus.PLANNED) {
            throw new BusinessRuleException("Seul un ordre au statut PLANNED peut être modifié");
        }
        if (request.plannedQuantity() != null) {
            order.setPlannedQuantity(scale(request.plannedQuantity()));
        }
        if (request.startDate() != null) {
            order.setStartDate(request.startDate());
        }
        if (request.endDate() != null) {
            order.setEndDate(request.endDate());
        }
        checkDates(order.getStartDate(), order.getEndDate());
        auditService.log("PRODUCTION_ORDER_UPDATED", "ProductionOrder", id, order.getOrderNumber());
        return detail(orderRepository.save(order));
    }

    @Transactional
    public ProductionDto.OrderResponse changeStatus(Long id, ProductionStatus newStatus) {
        ProductionOrder order = findOrder(id);
        ProductionStatus current = order.getStatus();
        if (!TRANSITIONS.get(current).contains(newStatus)) {
            throw new BusinessRuleException("Transition de statut interdite : " + current + " -> " + newStatus);
        }
        if (newStatus == ProductionStatus.COMPLETED && batchRepository.countByProductionOrderId(id) == 0) {
            throw new BusinessRuleException("Impossible de terminer un ordre sans lot produit");
        }
        order.setStatus(newStatus);
        if (newStatus == ProductionStatus.IN_PROGRESS) {
            order.setStartDate(LocalDate.now());
        } else {
            order.setEndDate(LocalDate.now());
        }
        orderRepository.save(order);
        auditService.log("PRODUCTION_STATUS_CHANGED", "ProductionOrder", id,
                order.getOrderNumber() + " : " + current + " -> " + newStatus);
        return detail(order);
    }

    // ------------------------------------------------------------------ lots et consommations

    @Transactional
    public ProductionDto.OrderResponse addBatch(Long orderId, ProductionDto.BatchRequest request) {
        ProductionOrder order = findOrder(orderId);
        if (order.getStatus() != ProductionStatus.IN_PROGRESS) {
            throw new BusinessRuleException("Un lot ne peut être enregistré que pour un ordre IN_PROGRESS (statut actuel : "
                    + order.getStatus() + ")");
        }
        BigDecimal produced = scale(request.producedQuantity());
        if (produced.signum() <= 0) {
            throw new BusinessRuleException("La quantité produite doit être strictement positive", HttpStatus.BAD_REQUEST);
        }
        LocalDate date = request.productionDate() == null ? LocalDate.now() : request.productionDate();
        if (date.isAfter(LocalDate.now())) {
            throw new BusinessRuleException("La date de production ne peut pas être dans le futur", HttpStatus.BAD_REQUEST);
        }

        boolean generated = request.batchNumber() == null || request.batchNumber().isBlank();
        ProductionBatch batch = new ProductionBatch();
        batch.setProductionOrder(order);
        batch.setBatchNumber(generated ? tempNumber() : checkedBatchNumber(request.batchNumber()));
        batch.setProducedQuantity(produced);
        batch.setProductionDate(date);
        ProductionBatch saved = batchRepository.saveAndFlush(batch);
        if (generated) {
            saved.setBatchNumber(String.format("AST-LOT-%d-%03d", date.getYear(), saved.getId()));
        }

        // Le lot alimente le stock du produit fini.
        Stock productStock = stockService.lock(stockService.getOrCreateForProduct(order.getProduct()).getId());
        stockService.applyMovement(productStock, MovementType.IN, produced,
                "Production lot " + saved.getBatchNumber() + " (" + order.getOrderNumber() + ")", movementTime(date));

        if (request.consumptions() != null) {
            for (ProductionDto.ConsumptionLine line : request.consumptions()) {
                recordConsumption(saved, order, line);
            }
        }
        auditService.log("PRODUCTION_BATCH_CREATED", "ProductionBatch", saved.getId(),
                saved.getBatchNumber() + " : " + produced + " " + order.getProduct().getUnit());
        return detail(order);
    }

    @Transactional
    public ProductionDto.OrderResponse addConsumptions(Long batchId, ProductionDto.ConsumptionsRequest request) {
        ProductionBatch batch = batchRepository.findByIdWithOrder(batchId)
                .orElseThrow(() -> ResourceNotFoundException.of("Lot", batchId));
        ProductionOrder order = batch.getProductionOrder();
        if (order.getStatus() == ProductionStatus.CANCELLED || order.getStatus() == ProductionStatus.PLANNED) {
            throw new BusinessRuleException("Les consommations ne peuvent être enregistrées que pour un ordre IN_PROGRESS ou COMPLETED");
        }
        for (ProductionDto.ConsumptionLine line : request.consumptions()) {
            recordConsumption(batch, order, line);
        }
        auditService.log("MATERIAL_CONSUMPTION_RECORDED", "ProductionBatch", batchId,
                batch.getBatchNumber() + " : " + request.consumptions().size() + " ligne(s)");
        return detail(order);
    }

    private void recordConsumption(ProductionBatch batch, ProductionOrder order, ProductionDto.ConsumptionLine line) {
        RawMaterial material = rawMaterialRepository.findById(line.rawMaterialId())
                .orElseThrow(() -> ResourceNotFoundException.of("Matière première", line.rawMaterialId()));
        BigDecimal qty = scale(line.quantityConsumed());
        if (qty.signum() <= 0) {
            throw new BusinessRuleException("La quantité consommée doit être strictement positive", HttpStatus.BAD_REQUEST);
        }
        // UNIQUE (batch_id, raw_material_id) : si la matière est déjà enregistrée pour ce lot, on cumule la quantité.
        MaterialConsumption consumption = consumptionRepository
                .findByBatchIdAndRawMaterialId(batch.getId(), material.getId()).orElse(null);
        if (consumption == null) {
            consumption = new MaterialConsumption();
            consumption.setBatch(batch);
            consumption.setRawMaterial(material);
            consumption.setQuantityConsumed(qty);
        } else {
            consumption.setQuantityConsumed(consumption.getQuantityConsumed().add(qty));
        }
        consumptionRepository.save(consumption);

        // La consommation diminue le stock de la matière ; refusée si le stock est insuffisant (rollback complet).
        Stock materialStock = stockService.lock(stockService.getOrCreateForRawMaterial(material).getId());
        stockService.applyMovement(materialStock, MovementType.OUT, qty,
                "Consommation lot " + batch.getBatchNumber() + " (" + order.getOrderNumber() + ")",
                movementTime(batch.getProductionDate()));
    }

    // ------------------------------------------------------------------ construction des réponses

    private ProductionDto.OrderResponse detail(ProductionOrder order) {
        List<ProductionBatch> batches = batchRepository.findByOrder(order.getId());
        Map<Long, List<ProductionDto.ConsumptionResponse>> byBatch = new HashMap<>();
        for (MaterialConsumption c : consumptionRepository.findByOrder(order.getId())) {
            byBatch.computeIfAbsent(c.getBatch().getId(), k -> new ArrayList<>()).add(ProductionDto.ConsumptionResponse.from(c));
        }
        BigDecimal produced = BigDecimal.ZERO;
        List<ProductionDto.BatchResponse> responses = new ArrayList<>();
        for (ProductionBatch b : batches) {
            produced = produced.add(b.getProducedQuantity());
            responses.add(ProductionDto.BatchResponse.from(b, byBatch.getOrDefault(b.getId(), List.of())));
        }
        return ProductionDto.OrderResponse.from(order, produced, batches.size(), responses);
    }

    private List<ProductionDto.OrderResponse> summaries(List<ProductionOrder> orders) {
        Map<Long, BigDecimal> producedByOrder = new HashMap<>();
        Map<Long, Integer> countByOrder = new HashMap<>();
        for (ProductionBatch b : batchRepository.findAllWithOrderAndProduct()) {
            Long orderId = b.getProductionOrder().getId();
            producedByOrder.merge(orderId, b.getProducedQuantity(), BigDecimal::add);
            countByOrder.merge(orderId, 1, Integer::sum);
        }
        return orders.stream()
                .map(o -> ProductionDto.OrderResponse.from(o,
                        producedByOrder.getOrDefault(o.getId(), BigDecimal.ZERO),
                        countByOrder.getOrDefault(o.getId(), 0), List.of()))
                .toList();
    }

    // ------------------------------------------------------------------ utilitaires

    private ProductionOrder findOrder(Long id) {
        return orderRepository.findByIdWithProduct(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Ordre de fabrication", id));
    }

    /** Numéro provisoire (unique, <= 30 caractères) remplacé par AST-ORD-/AST-LOT-aaaa-nnn une fois l'identifiant connu. */
    private static String tempNumber() {
        return "TMP" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
    }

    private String checkedBatchNumber(String requested) {
        String number = requested.trim().toUpperCase();
        if (number.length() > 30) {
            throw new BusinessRuleException("Le numéro de lot ne doit pas dépasser 30 caractères", HttpStatus.BAD_REQUEST);
        }
        if (batchRepository.existsByBatchNumber(number)) {
            throw new BusinessRuleException("Le numéro de lot " + number + " existe déjà");
        }
        return number;
    }

    private static LocalDateTime movementTime(LocalDate date) {
        return date.equals(LocalDate.now()) ? LocalDateTime.now() : date.atTime(12, 0);
    }

    private static void checkDates(LocalDate start, LocalDate end) {
        if (start != null && end != null && end.isBefore(start)) {
            throw new BusinessRuleException("La date de fin ne peut pas précéder la date de début", HttpStatus.BAD_REQUEST);
        }
    }

    private static BigDecimal scale(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(3, RoundingMode.HALF_UP);
    }
}
