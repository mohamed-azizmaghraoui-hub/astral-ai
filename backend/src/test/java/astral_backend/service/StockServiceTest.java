package astral_backend.service;

import astral_backend.dto.StockDto;
import astral_backend.entity.MovementType;
import astral_backend.entity.Product;
import astral_backend.entity.Stock;
import astral_backend.entity.StockMovement;
import astral_backend.exception.BusinessRuleException;
import astral_backend.repository.StockMovementRepository;
import astral_backend.repository.StockRepository;
import astral_backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StockServiceTest {

    @Mock
    StockRepository stockRepository;
    @Mock
    StockMovementRepository movementRepository;
    @Mock
    UserRepository userRepository;
    @Mock
    AuditService auditService;

    StockService service;
    Stock stock;

    @BeforeEach
    void setUp() {
        service = new StockService(stockRepository, movementRepository, userRepository, auditService);
        Product product = new Product();
        product.setId(1L);
        product.setReference("PNT001");
        product.setName("Peinture intérieure");
        product.setUnit("L");
        stock = new Stock();
        stock.setId(10L);
        stock.setProduct(product);
        stock.setQuantity(new BigDecimal("100.000"));
        stock.setMinimumQuantity(new BigDecimal("20.000"));
        when(stockRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(stock));
        when(stockRepository.save(any(Stock.class))).thenAnswer(inv -> inv.getArgument(0));
        when(movementRepository.save(any(StockMovement.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void entryIncreasesQuantity() {
        StockDto.MovementResult result = service.recordMovement(
                new StockDto.MovementRequest(10L, MovementType.IN, new BigDecimal("50"), "Réception"));
        assertEquals(0, new BigDecimal("150").compareTo(stock.getQuantity()));
        assertEquals(MovementType.IN, result.movement().movementType());
    }

    @Test
    void exitDecreasesQuantity() {
        service.recordMovement(new StockDto.MovementRequest(10L, MovementType.OUT, new BigDecimal("30"), "Expédition"));
        assertEquals(0, new BigDecimal("70").compareTo(stock.getQuantity()));
    }

    @Test
    void exitIsRejectedWhenStockIsInsufficient() {
        BusinessRuleException ex = assertThrows(BusinessRuleException.class, () ->
                service.recordMovement(new StockDto.MovementRequest(10L, MovementType.OUT, new BigDecimal("100.001"), null)));
        assertTrue(ex.getMessage().contains("Stock insuffisant"));
        assertEquals(0, new BigDecimal("100").compareTo(stock.getQuantity()));
        verify(movementRepository, never()).save(any(StockMovement.class));
    }

    @Test
    void quantityMustBeStrictlyPositive() {
        assertThrows(BusinessRuleException.class, () ->
                service.recordMovement(new StockDto.MovementRequest(10L, MovementType.IN, BigDecimal.ZERO, null)));
    }

    @Test
    void lowStockIsDetectedAtOrBelowThreshold() {
        stock.setQuantity(new BigDecimal("20.000"));
        assertTrue(stock.isLow());
        stock.setQuantity(new BigDecimal("20.001"));
        assertEquals(false, stock.isLow());
    }
}
