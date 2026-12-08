CREATE TABLE customers (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (name ~ '[^[:space:]]')
);

CREATE TABLE recipients (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id bigint NOT NULL REFERENCES customers (id),
    name text NOT NULL CHECK (name ~ '[^[:space:]]'),
    UNIQUE (customer_id, id)
);

CREATE TABLE transfers (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id bigint NOT NULL REFERENCES customers (id),
    recipient_id bigint NOT NULL,
    amount numeric NOT NULL,
    fee numeric NOT NULL,
    total numeric NOT NULL,
    status text NOT NULL DEFAULT 'PENDING',
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transfers_recipient_owner_fk
        FOREIGN KEY (customer_id, recipient_id) REFERENCES recipients (customer_id, id),
    CONSTRAINT transfers_amount_check
        CHECK (amount BETWEEN 10.00 AND 1000.00 AND amount = round(amount, 2)),
    CONSTRAINT transfers_fee_check CHECK (fee = greatest(2.00, round(amount * 0.03, 2))),
    CONSTRAINT transfers_total_check CHECK (total = amount + fee),
    CONSTRAINT transfers_status_check CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED'))
);

CREATE INDEX transfers_customer_history_idx ON transfers (customer_id, created_at DESC, id DESC);
CREATE INDEX transfers_pending_age_idx ON transfers (created_at, id) WHERE status = 'PENDING';
