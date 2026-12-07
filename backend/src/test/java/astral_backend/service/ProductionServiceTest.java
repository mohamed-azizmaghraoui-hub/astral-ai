package astral_backend.service;

import astral_backend.dto.ProductionDto;
import astral_backend.entity.Product;
import astral_backend.entity.ProductionOrder;
import astral_backend.entity.ProductionStatus;
import astral_backend.exception.BusinessRuleException;
import astral_backend.repository.MaterialConsumptionRepository;
import astral_backend.repository.ProductRepository;
import astral_backend.repository.ProductionBatchRepository;
import astral_backend.repository.ProductionOrderRepository;
import astral_backend.repository.RawMaterialRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProductionServiceTest {

    @Mock
    ProductionOrderRepository orderRepository;
    @Mock
    ProductionBatchRepository batchRepository;
    @Mock
    MaterialConsumptionRepository consumptionRepository;
    @Mock
    ProductRepository productRepository;
    @Mock
    RawMaterialRepository rawMaterialRepository;
    @Mock
    StockService stockService;
    @Mock
    AuditService auditService;

    ProductionService service;
    ProductionOrder order;

    @BeforeEach
    void setUp() {
        service = new ProductionService(orderRepository, batchRepository, consumptionRepository, productRepository,
                rawMaterialRepository, stockService, auditService);
        Product product = new Product();
        product.setId(1L);
        product.setReference("PNT001");
        product.setName("Peinture intérieure");
        product.setUnit("L");
        order = new ProductionOrder();
        order.setId(5L);
        order.setOrderNumber("OF-2026-00005");
        order.setProduct(product);
        order.setPlannedQuantity(new BigDecimal("500.000"));
        order.setStatus(ProductionStatus.PLANNED);
        when(orderRepository.findByIdWithProduct(5L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(ProductionOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        when(batchRepository.findByOrder(5L)).thenReturn(List.of());
        when(consumptionRepository.findByOrder(5L)).thenReturn(List.of());
    }

    @Test
    void plannedOrderCanStart() {
        ProductionDto.OrderResponse response = service.changeStatus(5L, ProductionStatus.IN_PROGRESS);
        assertEquals(ProductionStatus.IN_PROGRESS, response.status());
        assertEquals(LocalDate.now(), response.startDate());
    }

    @Test
    void plannedOrderCannotBeCompletedDirectly() {
        assertThrows(BusinessRuleException.class, () -> service.changeStatus(5L, ProductionStatus.COMPLETED));
    }

    @Test
    void completedOrderIsFinal() {
        order.setStatus(ProductionStatus.COMPLETED);
        assertThrows(BusinessRuleException.class, () -> service.changeStatus(5L, ProductionStatus.IN_PROGRESS));
        assertThrows(BusinessRuleException.class, () -> service.changeStatus(5L, ProductionStatus.CANCELLED));
    }

    @Test
    void orderCannotBeCompletedWithoutBatch() {
        order.setStatus(ProductionStatus.IN_PROGRESS);
        when(batchRepository.countByProductionOrderId(5L)).thenReturn(0L);
        assertThrows(BusinessRuleException.class, () -> service.changeStatus(5L, ProductionStatus.COMPLETED));
    }

    @Test
    void batchRequiresInProgressOrder() {
        ProductionDto.BatchRequest request = new ProductionDto.BatchRequest(null, new BigDecimal("100"), null, null);
        assertThrows(BusinessRuleException.class, () -> service.addBatch(5L, request));
    }
}
