package com.wiremit.transfers;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

record Transfer(long id, long customerId, long recipientId, BigDecimal amount, BigDecimal fee,
                BigDecimal total, Status status, OffsetDateTime createdAt) {

    enum Status {
        PENDING, PAID, FAILED, CANCELLED
    }
}
