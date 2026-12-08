package com.wiremit.transfers;

import java.math.BigDecimal;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FeeCalculatorTest {

    @ParameterizedTest(name = "USD {0} has a USD {1} fee")
    @CsvSource({
            "10.00, 2.00",
            "50.00, 2.00",
            "66.67, 2.00",
            "100.00, 3.00",
            "1000.00, 30.00",
            "67.49, 2.02",
            "67.50, 2.03"
    })
    void calculatesFeeToTheCent(String amount, String expectedFee) {
        assertEquals(new BigDecimal(expectedFee), FeeCalculator.calculateFee(new BigDecimal(amount)));
    }
}
