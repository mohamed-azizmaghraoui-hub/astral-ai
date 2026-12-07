package astral_backend.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AnalyticsServiceTest {

    @Test
    void achievementRateIsProducedOverPlannedTimes100() {
        assertEquals(new BigDecimal("95.00"), AnalyticsService.rate(new BigDecimal("475"), new BigDecimal("500")));
    }

    @Test
    void achievementRateIsNullWhenNothingIsPlanned() {
        assertNull(AnalyticsService.rate(new BigDecimal("10"), BigDecimal.ZERO));
    }

    @Test
    void variationComparesTwoPeriods() {
        assertEquals(new BigDecimal("20.00"), AnalyticsService.variation(new BigDecimal("120"), new BigDecimal("100")));
        assertEquals(new BigDecimal("-50.00"), AnalyticsService.variation(new BigDecimal("50"), new BigDecimal("100")));
        assertNull(AnalyticsService.variation(new BigDecimal("50"), BigDecimal.ZERO));
    }
}
