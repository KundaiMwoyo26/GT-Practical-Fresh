package com.wiremit.transfers;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class TransferController {

    private static final BigDecimal MIN_AMOUNT = new BigDecimal("10.00");
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("1000.00");

    private final TransferRepository transfers;

    TransferController(TransferRepository transfers) {
        this.transfers = transfers;
    }

    @PostMapping("/transfers")
    ResponseEntity<Transfer> create(@RequestBody CreateTransfer request) {
        long customerId = positiveId(request.customerId(), "customerId");
        long recipientId = positiveId(request.recipientId(), "recipientId");
        BigDecimal amount = validateAmount(request.amount());
        BigDecimal fee = FeeCalculator.calculateFee(amount);

        Transfer transfer = transfers.create(customerId, recipientId, amount, fee)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, transfers.customerExists(customerId)
                        ? "recipientId must identify a recipient belonging to this customer"
                        : "customerId does not identify an existing customer"));
        return ResponseEntity.created(URI.create("/transfers/" + transfer.id())).body(transfer);
    }

    @GetMapping("/transfers/{id}")
    Transfer get(@PathVariable long id) {
        return transfers.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transfer not found"));
    }

    @PatchMapping("/transfers/{id}/cancel")
    Transfer cancel(@PathVariable long id) {
        return transfers.cancel(id).orElseGet(() -> {
            get(id);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only PENDING transfers can be cancelled");
        });
    }

    @GetMapping("/customers/{id}/transfers")
    List<Transfer> history(@PathVariable long id, @RequestParam(required = false) String status) {
        return transfers.history(id, parseStatus(status));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> statusError(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode())
                .body(Map.of("message", exception.getReason()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String, String>> invalidBody() {
        return ResponseEntity.badRequest().body(Map.of("message",
                "Request body must be a JSON object with numeric customerId, recipientId, and amount fields"));
    }

    private static long positiveId(BigDecimal value, String field) {
        if (value != null && value.signum() > 0) {
            try {
                return value.longValueExact();
            } catch (ArithmeticException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be a positive integer");
            }
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be a positive integer");
    }

    private static BigDecimal validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(MIN_AMOUNT) < 0 || amount.compareTo(MAX_AMOUNT) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "amount must be between 10.00 and 1000.00 USD");
        }
        if (amount.stripTrailingZeros().scale() > 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "amount must be representable to the cent");
        }
        return amount.setScale(2);
    }

    private static Transfer.Status parseStatus(String status) {
        if (status == null) {
            return null;
        }
        try {
            return Transfer.Status.valueOf(status);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "status must be PENDING, PAID, FAILED, or CANCELLED");
        }
    }

    record CreateTransfer(BigDecimal customerId, BigDecimal recipientId, BigDecimal amount) {
    }
}
