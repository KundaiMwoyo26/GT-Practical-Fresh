DO $$
BEGIN
    IF (SELECT count(*) FROM customers) <> 3
       OR (SELECT count(*) FROM recipients) <> 4
       OR (SELECT count(*) FROM transfers) <> 10
       OR (SELECT count(DISTINCT status) FROM transfers) <> 4
       OR (SELECT count(DISTINCT created_at::date) FROM transfers) < 2 THEN
        RAISE EXCEPTION 'Seed data must contain three customers, four recipients, and ten transfers across all four statuses and multiple dates';
    END IF;
END;
$$;

CREATE FUNCTION expect_rejection(statement text, expected_state text, expected_constraint text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    actual_state text;
    actual_constraint text;
BEGIN
    EXECUTE statement;
    RAISE EXCEPTION 'Statement unexpectedly succeeded: %', statement;
EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS actual_state = RETURNED_SQLSTATE, actual_constraint = CONSTRAINT_NAME;
    IF actual_state <> expected_state OR
       (expected_constraint IS NOT NULL AND actual_constraint <> expected_constraint) THEN
        RAISE EXCEPTION 'Expected % (%), got % (%) for %', expected_state, expected_constraint,
            actual_state, actual_constraint, statement;
    END IF;
END;
$$;

TRUNCATE transfers, recipients, customers RESTART IDENTITY;
INSERT INTO customers (name) VALUES ('Alice'), ('Bob'), ('Carol'), ('Dan'), ('Eve'), ('Frank');
INSERT INTO recipients (customer_id, name) VALUES
    (1, 'Alice Recipient'), (2, 'Bob Recipient'), (3, 'Carol Recipient'),
    (5, 'Eve Recipient'), (6, 'Frank Recipient');

\echo REPORT empty-pending
-- QUERY_PENDING
\echo REPORT empty-monthly
-- QUERY_MONTHLY
\echo REPORT everyone-never-sent
-- QUERY_NEVER_SENT

INSERT INTO transfers (customer_id, recipient_id, amount, fee, total) VALUES
    (1, 1, 10.00, 2.00, 12.00), (1, 1, 1000.00, 30.00, 1030.00);

DO $$
BEGIN
    IF (SELECT count(*) FROM transfers WHERE status = 'PENDING' AND created_at = CURRENT_TIMESTAMP) <> 2 THEN
        RAISE EXCEPTION 'Transfers did not get their default status and timestamp';
    END IF;

    PERFORM expect_rejection('INSERT INTO customers (name) VALUES (NULL)', '23502');
    PERFORM expect_rejection($sql$INSERT INTO customers (name) VALUES (E' \t')$sql$, '23514');
    PERFORM expect_rejection($sql$INSERT INTO customers (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'Duplicate')$sql$, '23505');
    PERFORM expect_rejection($sql$INSERT INTO recipients (id, customer_id, name) OVERRIDING SYSTEM VALUE VALUES (1, 1, 'Duplicate')$sql$, '23505');
    PERFORM expect_rejection($sql$INSERT INTO recipients (customer_id, name) VALUES (999, 'Unknown owner')$sql$, '23503');
    PERFORM expect_rejection($sql$INSERT INTO recipients (customer_id, name) VALUES (1, ' ') $sql$, '23514');
    PERFORM expect_rejection('UPDATE recipients SET customer_id = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE recipients SET name = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('INSERT INTO transfers (id, customer_id, recipient_id, amount, fee, total) OVERRIDING SYSTEM VALUE VALUES (1, 1, 1, 10, 2, 12)', '23505');
    PERFORM expect_rejection('UPDATE transfers SET customer_id = 999 WHERE id = 1', '23503');
    PERFORM expect_rejection('UPDATE transfers SET recipient_id = 999 WHERE id = 1', '23503', 'transfers_recipient_owner_fk');
    PERFORM expect_rejection('UPDATE transfers SET recipient_id = 2 WHERE id = 1', '23503', 'transfers_recipient_owner_fk');
    PERFORM expect_rejection('UPDATE recipients SET customer_id = 2 WHERE id = 1', '23503', 'transfers_recipient_owner_fk');
    PERFORM expect_rejection('DELETE FROM recipients WHERE id = 1', '23503', 'transfers_recipient_owner_fk');
    PERFORM expect_rejection('DELETE FROM customers WHERE id = 1', '23503');
    PERFORM expect_rejection('UPDATE transfers SET amount = 9.99, total = 11.99 WHERE id = 1', '23514', 'transfers_amount_check');
    PERFORM expect_rejection('UPDATE transfers SET amount = 1000.01, fee = 30, total = 1030.01 WHERE id = 1', '23514', 'transfers_amount_check');
    PERFORM expect_rejection('UPDATE transfers SET amount = 10.001, total = 12.001 WHERE id = 1', '23514', 'transfers_amount_check');
    PERFORM expect_rejection($sql$UPDATE transfers SET amount = 'NaN', fee = 'NaN', total = 'NaN' WHERE id = 1$sql$, '23514', 'transfers_amount_check');
    PERFORM expect_rejection($sql$UPDATE transfers SET amount = 'Infinity', fee = 'Infinity', total = 'Infinity' WHERE id = 1$sql$, '23514', 'transfers_amount_check');
    PERFORM expect_rejection('UPDATE transfers SET fee = 1.99, total = 11.99 WHERE id = 1', '23514', 'transfers_fee_check');
    PERFORM expect_rejection('UPDATE transfers SET fee = 29.99, total = 1029.99 WHERE id = 2', '23514', 'transfers_fee_check');
    PERFORM expect_rejection('UPDATE transfers SET total = 12.01 WHERE id = 1', '23514', 'transfers_total_check');
    PERFORM expect_rejection($sql$UPDATE transfers SET status = 'UNKNOWN' WHERE id = 1$sql$, '23514', 'transfers_status_check');
    PERFORM expect_rejection($sql$UPDATE transfers SET status = 'paid' WHERE id = 1$sql$, '23514', 'transfers_status_check');
    PERFORM expect_rejection('UPDATE transfers SET status = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET amount = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET fee = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET total = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET created_at = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET recipient_id = NULL WHERE id = 1', '23502');
    PERFORM expect_rejection('UPDATE transfers SET customer_id = NULL WHERE id = 1', '23502');
END;
$$;

INSERT INTO transfers (id, customer_id, recipient_id, amount, fee, total, status, created_at)
OVERRIDING SYSTEM VALUE VALUES
    (105, 1, 1, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '1 hour 1 microsecond'),
    (104, 1, 1, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '1 hour 1 microsecond'),
    (103, 1, 1, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '1 hour'),
    (102, 2, 2, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '1 hour' + INTERVAL '1 microsecond'),
    (101, 2, 2, 10, 2, 12, 'PAID', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
    (106, 2, 2, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '5 hours'),
    (107, 1, 1, 10, 2, 12, 'FAILED', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
    (108, 1, 1, 10, 2, 12, 'CANCELLED', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
    (109, 1, 1, 10, 2, 12, 'PENDING', CURRENT_TIMESTAMP + INTERVAL '1 hour');

\echo REPORT pending
-- QUERY_PENDING

TRUNCATE transfers RESTART IDENTITY;

-- Month boundaries in UTC are 22:00 on the preceding date in Harare's UTC+2 offset.
WITH boundaries AS (
    SELECT (date_trunc('month', CURRENT_TIMESTAMP + INTERVAL '2 hours') - INTERVAL '2 hours') AS starts_at,
           (date_trunc('month', CURRENT_TIMESTAMP + INTERVAL '2 hours') + INTERVAL '1 month' - INTERVAL '2 hours') AS ends_at
)
INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at)
SELECT v.customer_id, v.recipient_id, v.amount, v.fee, v.amount + v.fee, v.status, v.created_at
FROM boundaries
CROSS JOIN LATERAL (VALUES
    (1, 1, 500, 15, 'PAID', starts_at - INTERVAL '1 microsecond'),
    (1, 1, 100, 3, 'PAID', starts_at),
    (1, 1, 50, 2, 'PENDING', starts_at + INTERVAL '1 day'),
    (1, 1, 25, 2, 'FAILED', starts_at + INTERVAL '2 days'),
    (1, 1, 10, 2, 'CANCELLED', ends_at - INTERVAL '1 microsecond'),
    (1, 1, 1000, 30, 'PAID', ends_at),
    (2, 2, 400, 12, 'PAID', starts_at + INTERVAL '1 day'),
    (2, 2, 100, 3, 'PAID', starts_at + INTERVAL '1 day'),
    (5, 4, 185, 5.55, 'PAID', starts_at + INTERVAL '1 day'),
    (6, 5, 1000, 30, 'PAID', starts_at - INTERVAL '2 days')
) AS v(customer_id, recipient_id, amount, fee, status, created_at);

\echo REPORT monthly
-- QUERY_MONTHLY
\echo REPORT never-sent
-- QUERY_NEVER_SENT

WITH new_recipient AS (
    INSERT INTO recipients (customer_id, name) VALUES (4, 'Dan Recipient')
    RETURNING id, customer_id
)
INSERT INTO transfers (customer_id, recipient_id, amount, fee, total)
SELECT customer_id, id, 10, 2, 12 FROM new_recipient
UNION ALL
SELECT 3, 3, 10, 2, 12;

\echo REPORT no-never-sent
-- QUERY_NEVER_SENT
