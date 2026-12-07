package astral_backend.service;

import astral_backend.dto.AnalyticsDto;
import astral_backend.dto.StockDto;
import astral_backend.entity.MaterialConsumption;
import astral_backend.entity.ProductionBatch;
import astral_backend.entity.ProductionOrder;
import astral_backend.entity.ProductionStatus;
import astral_backend.entity.Stock;
import astral_backend.repository.MaterialConsumptionRepository;
import astral_backend.repository.ProductionBatchRepository;
import astral_backend.repository.ProductionOrderRepository;
import astral_backend.repository.StockMovementRepository;
import astral_backend.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Indicateurs BI du plan §7. Les valeurs sont calculées de façon déterministe à partir des données ;
 * ce sont ces mêmes méthodes que l'assistant IA appelle (getStockStatistics, getProductionByMonth, getMaterialConsumption...).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {

    private final StockRepository stockRepository;
    private final StockMovementRepository movementRepository;
    private final ProductionOrderRepository orderRepository;
    private final ProductionBatchRepository batchRepository;
    private final MaterialConsumptionRepository consumptionRepository;
    private final ProductionService productionService;

    // ------------------------------------------------------------------ stock

    public AnalyticsDto.StockOverview stockOverview() {
        List<Stock> stocks = stockRepository.findAllWithItems();

        Map<String, BigDecimal> totals = new TreeMap<>();
        Map<String, Integer> counts = new HashMap<>();
        Map<String, BigDecimal> categoryTotals = new TreeMap<>();
        Map<String, Integer> categoryCounts = new HashMap<>();
        List<StockDto.Response> low = new ArrayList<>();

        for (Stock s : stocks) {
            String key = s.getItemType() + "|" + s.getItemUnit();
            totals.merge(key, s.getQuantity(), BigDecimal::add);
            counts.merge(key, 1, Integer::sum);
            if (s.getProduct() != null) {
                String category = s.getItemCategory() == null ? "Sans catégorie" : s.getItemCategory();
                String ckey = category + "|" + s.getItemUnit();
                categoryTotals.merge(ckey, s.getQuantity(), BigDecimal::add);
                categoryCounts.merge(ckey, 1, Integer::sum);
            }
            if (s.isLow()) {
                low.add(StockDto.Response.from(s));
            }
        }
        List<AnalyticsDto.StockTotal> totalList = totals.entrySet().stream().map(e -> {
            String[] parts = e.getKey().split("\\|", 2);
            return new AnalyticsDto.StockTotal(parts[0], parts[1], e.getValue(), counts.get(e.getKey()));
        }).toList();
        List<AnalyticsDto.CategoryStock> categoryList = categoryTotals.entrySet().stream().map(e -> {
            String[] parts = e.getKey().split("\\|", 2);
            return new AnalyticsDto.CategoryStock(parts[0], parts[1], e.getValue(), categoryCounts.get(e.getKey()));
        }).toList();
        low.sort(Comparator.comparing(StockDto.Response::reference));
        return new AnalyticsDto.StockOverview(totalList, categoryList, low.size(), low);
    }

    // ------------------------------------------------------------------ production

    public AnalyticsDto.ProductionAnalytics production(LocalDate from, LocalDate to, Long productId, String category) {
        List<ProductionBatch> batches = batchRepository.findAllWithOrderAndProduct().stream()
                .filter(b -> inRange(b.getProductionDate(), from, to))
                .filter(b -> productId == null || b.getProductionOrder().getProduct().getId().equals(productId))
                .filter(b -> matchesCategory(b.getProductionOrder().getProduct().getCategory(), category))
                .toList();

        BigDecimal total = BigDecimal.ZERO;
        Map<Long, AnalyticsDto.ProductQuantity> byProduct = new LinkedHashMap<>();
        Map<YearMonth, BigDecimal> monthly = new TreeMap<>();
        for (ProductionBatch b : batches) {
            var product = b.getProductionOrder().getProduct();
            total = total.add(b.getProducedQuantity());
            byProduct.merge(product.getId(),
                    new AnalyticsDto.ProductQuantity(product.getId(), product.getReference(), product.getName(),
                            product.getCategory(), product.getUnit(), b.getProducedQuantity()),
                    (a, n) -> new AnalyticsDto.ProductQuantity(a.productId(), a.reference(), a.name(), a.category(),
                            a.unit(), a.quantity().add(n.quantity())));
            monthly.merge(YearMonth.from(b.getProductionDate()), b.getProducedQuantity(), BigDecimal::add);
        }
        List<AnalyticsDto.ProductQuantity> productList = new ArrayList<>(byProduct.values());
        productList.sort(Comparator.comparing(AnalyticsDto.ProductQuantity::quantity).reversed());

        // Taux de réalisation : ordres non annulés démarrant dans la période, quantités produites de leurs lots.
        Map<Long, BigDecimal> producedByOrder = new HashMap<>();
        for (ProductionBatch b : batchRepository.findAllWithOrderAndProduct()) {
            producedByOrder.merge(b.getProductionOrder().getId(), b.getProducedQuantity(), BigDecimal::add);
        }
        BigDecimal planned = BigDecimal.ZERO;
        BigDecimal producedOnPlanned = BigDecimal.ZERO;
        for (ProductionOrder o : orderRepository.findAllWithProduct()) {
            if (o.getStatus() == ProductionStatus.CANCELLED) {
                continue;
            }
            if ((from != null || to != null) && (o.getStartDate() == null || !inRange(o.getStartDate(), from, to))) {
                continue;
            }
            if (productId != null && !o.getProduct().getId().equals(productId)) {
                continue;
            }
            if (!matchesCategory(o.getProduct().getCategory(), category)) {
                continue;
            }
            planned = planned.add(o.getPlannedQuantity());
            producedOnPlanned = producedOnPlanned.add(producedByOrder.getOrDefault(o.getId(), BigDecimal.ZERO));
        }
        return new AnalyticsDto.ProductionAnalytics(from, to, total, productList, withVariation(monthly),
                planned, producedOnPlanned, rate(producedOnPlanned, planned));
    }

    // ------------------------------------------------------------------ consommation

    public AnalyticsDto.ConsumptionAnalytics consumption(LocalDate from, LocalDate to) {
        List<MaterialConsumption> consumptions = consumptionRepository.findAllWithBatchAndMaterial().stream()
                .filter(c -> inRange(c.getBatch().getProductionDate(), from, to))
                .toList();

        Map<Long, AnalyticsDto.MaterialQuantity> byMaterial = new LinkedHashMap<>();
        Map<String, AnalyticsDto.MonthMaterialQuantity> monthly = new TreeMap<>();
        for (MaterialConsumption c : consumptions) {
            var m = c.getRawMaterial();
            byMaterial.merge(m.getId(),
                    new AnalyticsDto.MaterialQuantity(m.getId(), m.getReference(), m.getName(), m.getUnit(), c.getQuantityConsumed()),
                    (a, n) -> new AnalyticsDto.MaterialQuantity(a.materialId(), a.reference(), a.name(), a.unit(),
                            a.quantity().add(n.quantity())));
            String month = YearMonth.from(c.getBatch().getProductionDate()).toString();
            String key = month + "|" + m.getReference();
            monthly.merge(key,
                    new AnalyticsDto.MonthMaterialQuantity(month, m.getId(), m.getReference(), m.getName(), m.getUnit(), c.getQuantityConsumed()),
                    (a, n) -> new AnalyticsDto.MonthMaterialQuantity(a.month(), a.materialId(), a.reference(), a.name(),
                            a.unit(), a.quantity().add(n.quantity())));
        }
        List<AnalyticsDto.MaterialQuantity> materialList = new ArrayList<>(byMaterial.values());
        materialList.sort(Comparator.comparing(AnalyticsDto.MaterialQuantity::quantity).reversed());
        AnalyticsDto.MaterialQuantity top = materialList.isEmpty() ? null : materialList.get(0);
        return new AnalyticsDto.ConsumptionAnalytics(from, to, materialList, new ArrayList<>(monthly.values()), top);
    }

    // ------------------------------------------------------------------ tableau de bord

    public AnalyticsDto.Dashboard dashboard() {
        LocalDate today = LocalDate.now();
        YearMonth current = YearMonth.from(today);
        LocalDate thisStart = current.atDay(1);
        YearMonth previous = current.minusMonths(1);

        AnalyticsDto.ProductionAnalytics thisMonth = production(thisStart, today, null, null);
        AnalyticsDto.ProductionAnalytics previousMonth = production(previous.atDay(1), previous.atEndOfMonth(), null, null);
        AnalyticsDto.ConsumptionAnalytics consumption = consumption(thisStart, today);

        List<StockDto.MovementResponse> movements = movementRepository.findRecent(PageRequest.of(0, 10)).stream()
                .map(StockDto.MovementResponse::from)
                .toList();

        return new AnalyticsDto.Dashboard(
                stockOverview(),
                thisMonth.totalProduced(),
                previousMonth.totalProduced(),
                variation(thisMonth.totalProduced(), previousMonth.totalProduced()),
                thisMonth.achievementRate(),
                consumption.topMaterial(),
                movements,
                productionService.recent(5),
                LocalDateTime.now());
    }

    // ------------------------------------------------------------------ calculs

    /** Taux de réalisation = (produit / planifié) x 100 ; null si rien n'est planifié. */
    public static BigDecimal rate(BigDecimal produced, BigDecimal planned) {
        if (planned == null || planned.signum() <= 0) {
            return null;
        }
        return produced.multiply(BigDecimal.valueOf(100)).divide(planned, 2, RoundingMode.HALF_UP);
    }

    /** Variation en % entre deux périodes ; null si la période de référence est vide. */
    public static BigDecimal variation(BigDecimal current, BigDecimal previous) {
        if (previous == null || previous.signum() <= 0) {
            return null;
        }
        return current.subtract(previous).multiply(BigDecimal.valueOf(100)).divide(previous, 2, RoundingMode.HALF_UP);
    }

    private static List<AnalyticsDto.MonthQuantity> withVariation(Map<YearMonth, BigDecimal> monthly) {
        List<AnalyticsDto.MonthQuantity> result = new ArrayList<>();
        BigDecimal previous = null;
        for (Map.Entry<YearMonth, BigDecimal> e : monthly.entrySet()) {
            result.add(new AnalyticsDto.MonthQuantity(e.getKey().toString(), e.getValue(), variation(e.getValue(), previous)));
            previous = e.getValue();
        }
        return result;
    }

    private static boolean inRange(LocalDate date, LocalDate from, LocalDate to) {
        return date != null && (from == null || !date.isBefore(from)) && (to == null || !date.isAfter(to));
    }

    private static boolean matchesCategory(String productCategory, String wanted) {
        return wanted == null || wanted.isBlank() || wanted.trim().equalsIgnoreCase(productCategory);
    }
}
