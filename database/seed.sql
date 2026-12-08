INSERT INTO customers (name) VALUES
    ('Rudo Moyo'),
    ('Tariro Dube'),
    ('Kuda Ncube');

INSERT INTO recipients (customer_id, name)
SELECT c.id, sample.recipient_name
FROM (VALUES
    ('Rudo Moyo', 'Nyasha Moyo'),
    ('Rudo Moyo', 'Tendai Moyo'),
    ('Tariro Dube', 'Farai Dube'),
    ('Kuda Ncube', 'Shingai Ncube')
) AS sample(customer_name, recipient_name)
JOIN customers AS c ON c.name = sample.customer_name;

WITH month_bounds AS (
    SELECT date_trunc('month', CURRENT_TIMESTAMP, 'Africa/Harare') AS month_start
)
INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at)
SELECT c.id, r.id, sample.amount, sample.fee, sample.amount + sample.fee,
       sample.status, sample.created_at
FROM month_bounds
CROSS JOIN LATERAL (VALUES
    ('Rudo Moyo', 'Nyasha Moyo', 10.00, 2.00, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '2 hours'),
    ('Rudo Moyo', 'Tendai Moyo', 50.00, 2.00, 'PAID', month_start),
    ('Rudo Moyo', 'Nyasha Moyo', 66.67, 2.00, 'FAILED', month_start - INTERVAL '1 day'),
    ('Rudo Moyo', 'Tendai Moyo', 100.00, 3.00, 'CANCELLED', CURRENT_TIMESTAMP - INTERVAL '1 day'),
    ('Rudo Moyo', 'Nyasha Moyo', 1000.00, 30.00, 'PAID', month_start - INTERVAL '4 days'),
    ('Tariro Dube', 'Farai Dube', 75.25, 2.26, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '15 minutes'),
    ('Tariro Dube', 'Farai Dube', 150.00, 4.50, 'PAID', month_start),
    ('Tariro Dube', 'Farai Dube', 18.00, 2.00, 'FAILED', CURRENT_TIMESTAMP - INTERVAL '6 hours'),
    ('Tariro Dube', 'Farai Dube', 250.00, 7.50, 'PENDING', CURRENT_TIMESTAMP - INTERVAL '3 hours'),
    ('Tariro Dube', 'Farai Dube', 500.00, 15.00, 'CANCELLED', month_start - INTERVAL '7 days')
) AS sample(customer_name, recipient_name, amount, fee, status, created_at)
JOIN customers AS c ON c.name = sample.customer_name
JOIN recipients AS r ON r.customer_id = c.id AND r.name = sample.recipient_name;
