package com.wiremit.transfers;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CustomerDirectoryController {

    private final JdbcTemplate database;

    CustomerDirectoryController(JdbcTemplate database) {
        this.database = database;
    }

    @GetMapping("/customers")
    List<Customer> customers() {
        return database.query("""
                SELECT c.id AS customer_id, c.name AS customer_name,
                       r.id AS recipient_id, r.name AS recipient_name
                FROM customers AS c
                LEFT JOIN recipients AS r ON r.customer_id = c.id
                ORDER BY c.id, r.name, r.id
                """, rows -> {
            var customers = new LinkedHashMap<Long, Customer>();
            while (rows.next()) {
                long customerId = rows.getLong("customer_id");
                String customerName = rows.getString("customer_name");
                Customer customer = customers.computeIfAbsent(customerId,
                        id -> new Customer(id, customerName, new ArrayList<>()));
                Long recipientId = rows.getObject("recipient_id", Long.class);
                if (recipientId != null) {
                    customer.recipients().add(new Recipient(recipientId, rows.getString("recipient_name")));
                }
            }
            return List.copyOf(customers.values());
        });
    }

    record Customer(long id, String name, List<Recipient> recipients) {
    }

    record Recipient(long id, String name) {
    }
}
