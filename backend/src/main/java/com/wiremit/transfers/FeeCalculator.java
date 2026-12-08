package com.wiremit.transfers;

import java.math.BigDecimal;
import java.math.RoundingMode;

final class FeeCalculator {

    private static final BigDecimal RATE = new BigDecimal("0.03");
    private static final BigDecimal MINIMUM_FEE = new BigDecimal("2.00");

    private FeeCalculator() {
    }

    static BigDecimal calculateFee(BigDecimal amount) {
        return amount.multiply(RATE).max(MINIMUM_FEE).setScale(2, RoundingMode.HALF_UP);
    }
}
