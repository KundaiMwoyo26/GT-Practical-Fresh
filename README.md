# Wiremit Transfers

![Wiremit transfer dashboard with account totals and recent transfers](docs/dashboard.png)

Wiremit Transfers is a demo service for sending USD to saved recipients. It validates recipient ownership, calculates the fee and total, stores the transfer as pending, and lets operators review or cancel pending transfers. The React dashboard shows recent activity, and the Transactions view supports search by recipient or transfer ID and filtering by status.

The implementation focuses on backend and data integrity. Java uses decimal arithmetic for the fee, PostgreSQL enforces recipient ownership with a composite foreign key, and cancellation uses a conditional database update so only one request can cancel a pending transfer.

| Part | Technology |
| --- | --- |
| API | Java 25, Spring Boot, JDBC, Maven |
| Database | PostgreSQL 17 with SQL schema, seed data, and reports |
| Web app | React, Vite, Nginx |
| Local setup and CI | Docker Compose and GitHub Actions |

## Run locally

Docker with the Compose v2 plugin is required. The container builds install the application dependencies. Python 3.11 or later and curl are used for the checks and API walkthrough below.

```sh
git clone https://github.com/KundaiMwoyo26/GT-Practical-Fresh.git
cd GT-Practical-Fresh
docker compose up --build --wait
```

- **Web app** at [localhost:4173](http://localhost:4173)
- **API health** at [localhost:8080/health](http://localhost:8080/health). A healthy service returns `{"status":"ok"}`. If PostgreSQL is unavailable, it returns HTTP 503.

On the first start, PostgreSQL loads [the schema](database/schema.sql) and [sample data](database/seed.sql). The seed includes three fictional customers, four recipients, and ten transfers across `PENDING`, `PAID`, `FAILED`, and `CANCELLED`. Compose waits for the database, API, and frontend to be ready.

The defaults work for local evaluation. To change the published ports or local database settings, copy [`.env.example`](.env.example) to `.env` before the first start. `WEB_PORT` and `API_PORT` control the browser and API ports. The API reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` from its environment.

Run `docker compose down` to stop the stack and keep the data. To start over with the seed data, use `docker compose down --volumes` followed by the startup command. Removing the volume deletes the local database.

## Operate the web app

1. Select a fictional customer from the demo account menu. The dashboard shows total transfers, pending transfers, paid amount, and recent activity for that customer.
2. Select **New transfer**, choose a saved recipient, and enter a USD amount. The form previews the fee and total before submission. A USD 100.00 transfer has a USD 3.00 fee and a USD 103.00 total.
3. Open **Transactions** to search by recipient or transfer ID and filter by status. Select a recipient name in the list to open that transfer. A pending transfer can be cancelled from its details.

## API

The API accepts USD amounts from 10.00 to 1,000.00 inclusive. It charges 3% with a USD 2.00 minimum. Amounts must be representable to the cent. Fees round to the nearest cent, with half cents rounded up. The total is the amount plus the fee.

| Endpoint | Result |
| --- | --- |
| `GET /health` | Returns HTTP 200 when PostgreSQL is reachable and HTTP 503 when it is unavailable. |
| `GET /customers` | Lists the demo customers and the saved recipients for each customer. |
| `POST /transfers` | Accepts `customerId`, `recipientId`, and `amount`. Returns HTTP 201 with the pending transfer and a `Location` header. Invalid input returns HTTP 400 with a message. |
| `GET /transfers/{id}` | Returns a transfer or HTTP 404. |
| `PATCH /transfers/{id}/cancel` | Returns the cancelled transfer, HTTP 404 for an unknown ID, or HTTP 409 if the transfer is no longer pending. |
| `GET /customers/{id}/transfers` | Lists transfers newest first. An optional `?status=PENDING` filters by an uppercase status. A customer with no matching transfers gets an empty list. |

### API walkthrough

With the seeded stack running, these commands create a transfer, look it up, reject an invalid amount, and cancel the original transfer. If the API uses a custom port, set `API_URL` before running the example.

```sh
api="${API_URL:-http://localhost:8080}"
transfer=$(curl -fsS "$api/transfers" \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"recipientId":1,"amount":100.00}')
printf '%s\n' "$transfer"
transfer_id=$(printf '%s\n' "$transfer" | python3 -c 'import json, sys; print(json.load(sys.stdin)["id"])')

curl -fsS "$api/transfers/$transfer_id"
printf '\n'

curl -sS -w '\nHTTP %{http_code}\n' "$api/transfers" \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"recipientId":1,"amount":9.99}'

curl -fsS -w '\nHTTP %{http_code}\n' -X PATCH "$api/transfers/$transfer_id/cancel"
```

The first transfer is `PENDING`. The USD 9.99 request returns HTTP 400. The cancellation returns HTTP 200 and changes the original transfer to `CANCELLED`.

## Database reports

Run the three reports in [queries.sql](database/queries.sql) against the running stack.

```sh
docker compose exec -T db sh -c \
  'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database/queries.sql
```

1. **Overdue pending transfers.** Lists transfers older than one hour with customer and recipient names. A transfer exactly one hour old is excluded.
2. **Monthly amounts and fees.** Uses the current calendar month in Harare, includes all statuses, and sorts customers by transfer amount from highest to lowest. Customers without transfers that month are omitted.
3. **Customers who have never sent a transfer.** Includes customers with saved recipients and no transfer history.

## Tests

The backend image build runs the JUnit suite, including the five fee examples in the brief and rounding checks. Once Compose is running, run the PostgreSQL and HTTP integration suites from the repository root.

```sh
python3 database/test_database.py
python3 backend/test_api.py
```

The SQL suite checks the constraints and reports in a temporary schema and rolls it back. The HTTP suite covers valid and invalid requests, history filtering, and concurrent cancellation. It adds two fictional transfers to the demo database. If the API port was changed, pass `--base-url` with the updated URL. The [GitHub Actions workflow](.github/workflows/ci.yml) builds the app and runs these checks on each push.

## Scope and next steps

The demo persists transfer records and supports creation, lookup, cancellation, and history. `PAID` and `FAILED` are represented in the seed data. For a production service, the next steps would be operator authentication, customer-level authorization, and payment-provider integration to drive settlement.
