-- Pending transfers strictly older than one hour.
SELECT t.id AS transfer_id, c.name AS customer_name, r.name AS recipient_name, t.created_at
FROM transfers AS t
JOIN customers AS c ON c.id = t.customer_id
JOIN recipients AS r ON r.id = t.recipient_id AND r.customer_id = t.customer_id
WHERE t.status = 'PENDING' AND t.created_at < CURRENT_TIMESTAMP - INTERVAL '1 hour'
ORDER BY t.created_at, t.id;

-- Amounts and fees by customer in the current Harare calendar month.
WITH month_boundary AS (
    SELECT date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Harare') AS month_start
)
SELECT c.id AS customer_id, c.name AS customer_name,
       sum(t.amount) AS total_amount, sum(t.fee) AS total_fees
FROM transfers AS t
JOIN customers AS c ON c.id = t.customer_id
CROSS JOIN month_boundary AS m
WHERE t.created_at >= (m.month_start AT TIME ZONE 'Africa/Harare')
  AND t.created_at < ((m.month_start + INTERVAL '1 month') AT TIME ZONE 'Africa/Harare')
GROUP BY c.id, c.name
ORDER BY total_amount DESC, c.id;

-- Customers with no transfer history, including customers with saved recipients.
SELECT c.id AS customer_id, c.name AS customer_name
FROM customers AS c
WHERE NOT EXISTS (SELECT 1 FROM transfers AS t WHERE t.customer_id = c.id)
ORDER BY c.id;
