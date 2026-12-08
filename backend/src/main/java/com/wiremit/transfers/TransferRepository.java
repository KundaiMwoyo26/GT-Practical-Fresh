package com.wiremit.transfers;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
class TransferRepository {

    private static final String COLUMNS = "id, customer_id, recipient_id, amount, fee, total, status, created_at";
    private static final RowMapper<Transfer> MAPPER = (row, rowNumber) -> new Transfer(
            row.getLong("id"), row.getLong("customer_id"), row.getLong("recipient_id"),
            row.getBigDecimal("amount"), row.getBigDecimal("fee"), row.getBigDecimal("total"),
            Transfer.Status.valueOf(row.getString("status")), row.getObject("created_at", OffsetDateTime.class));

    private final JdbcTemplate database;

    TransferRepository(JdbcTemplate database) {
        this.database = database;
    }

    Optional<Transfer> create(long customerId, long recipientId, BigDecimal amount, BigDecimal fee) {
        return database.query("""
                INSERT INTO transfers (customer_id, recipient_id, amount, fee, total)
                SELECT customer_id, id, ?, ?, ?
                FROM recipients
                WHERE customer_id = ? AND id = ?
                FOR KEY SHARE
                RETURNING
                """ + COLUMNS, MAPPER, amount, fee, amount.add(fee), customerId, recipientId).stream().findFirst();
    }

    boolean customerExists(long customerId) {
        return Boolean.TRUE.equals(database.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM customers WHERE id = ?)", Boolean.class, customerId));
    }

    Optional<Transfer> find(long id) {
        return database.query("SELECT " + COLUMNS + " FROM transfers WHERE id = ?", MAPPER, id)
                .stream().findFirst();
    }

    Optional<Transfer> cancel(long id) {
        return database.query("""
                UPDATE transfers SET status = 'CANCELLED'
                WHERE id = ? AND status = 'PENDING'
                RETURNING
                """ + COLUMNS, MAPPER, id).stream().findFirst();
    }

    List<Transfer> history(long customerId, Transfer.Status status) {
        String history = "SELECT " + COLUMNS + " FROM transfers WHERE customer_id = ?";
        String newestFirst = " ORDER BY created_at DESC, id DESC";
        if (status == null) {
            return database.query(history + newestFirst, MAPPER, customerId);
        }
        return database.query(history + " AND status = ?" + newestFirst, MAPPER, customerId, status.name());
    }
}
