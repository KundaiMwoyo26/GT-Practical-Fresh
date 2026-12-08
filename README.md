# GT-Practical

Wiremit transfers service for the Graduate Trainee engineering practical. I focused on backend validation because a transfer must charge the correct amount and reach a recipient saved by that customer. The API tests exercise those rules against PostgreSQL.

## Project layout

| Path | Contents |
| --- | --- |
| `database/` | PostgreSQL `schema.sql`, `seed.sql`, and `queries.sql` |
| `backend/` | Java 25 API with Spring Boot, Maven, and JUnit tests |
| `frontend/` | React transfers workspace built with Vite |
| `.github/workflows/` | GitHub Actions workflow that runs the tests on pushes |
| Repository root | Docker Compose configuration and `.env.example` |

## Run locally

With Docker and Docker Compose v2 installed, start PostgreSQL, the API, and the React frontend from the repository root.

```sh
docker compose up --build --wait
```

Open [the React transfers workspace](http://localhost:4173) when the command completes. The dashboard summarizes the selected demo account. Use **New transfer** to open the transfer form, or **Transactions** to search by recipient or transfer ID, filter by status, view details, and cancel pending transfers. The backend checks its PostgreSQL connection before the frontend starts, and Compose also checks the full chain through the frontend proxy.

```sh
curl --fail http://localhost:8080/health
```

A healthy API returns `{"status":"ok"}`. If it cannot reach PostgreSQL, it returns HTTP 503. The backend reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` from the environment. Compose supplies local defaults. Copy `.env.example` to `.env` before the first run to customize the database credentials or published ports. If another stack is using the defaults, set `API_PORT` and `WEB_PORT` to unused ports.

Use `docker compose down` to stop the services and retain the database volume.

## Build and test

Run the same checks that GitHub Actions runs on each push. The test scripts use the Python 3.11 standard library and work on newer versions.

```sh
docker compose up --build --wait
python3 database/test_database.py
python3 backend/test_api.py
```

The backend build runs JUnit, and the frontend build produces the Vite bundle. The HTTP tests add two sample transfers. Pass `--base-url http://localhost:<port>` if you changed the API port.

For frontend development, leave the Compose stack running and start Vite from `frontend/` with `npm ci` followed by `npm run dev -- --port 5174`. Vite sends `/api` requests to `http://localhost:8080` by default. Set `API_TARGET` if you change the API port.

## Task 1 database

On a new PostgreSQL volume, Compose loads `database/schema.sql` and `database/seed.sql`. The seed contains three fictional customers, four recipients, and ten transfers across all four statuses. If you have an empty volume from the original scaffold, start the stack with the updated Compose file, then load the schema and seed once in a single transaction.

```sh
docker compose exec -T db sh -c 'exec psql -X -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/01-schema.sql -f /docker-entrypoint-initdb.d/02-seed.sql'
```

Run all three reports from the repository root.

```sh
docker compose exec -T db sh -c 'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database/queries.sql
```

The database tests run in a temporary schema that is rolled back. The monthly report uses Harare calendar boundaries and totals all transfer statuses. It returns customers with transfers recorded in that month. The pending report uses a strict cutoff, so a transfer exactly one hour old is excluded. Amounts must be representable to the cent, and fees round to the nearest cent with half cents rounded up.

## Transfer API

All transfer amounts are in USD.

| Endpoint | Result |
| --- | --- |
| `GET /customers` | Returns demo customers with their saved recipients. |
| `POST /transfers` | Creates a pending transfer and returns HTTP 201 with its details and a `Location` header. Invalid input returns HTTP 400 with a message. |
| `GET /transfers/{id}` | Returns the transfer or HTTP 404. |
| `PATCH /transfers/{id}/cancel` | Returns the cancelled transfer, HTTP 404 for an unknown ID, or HTTP 409 if the transfer is no longer pending. |
| `GET /customers/{id}/transfers` | Returns transfers newest first, with an empty list if there are none. Add `?status=PENDING` to filter by an exact uppercase status. An invalid status returns HTTP 400. |

## Presentation rehearsal

Allow about ten minutes. Start a separate Compose project from the repository root so it seeds a fresh database. The example uses ports 18093 and 14193 to leave the default ports free.

```sh
DEMO_PROJECT="wiremit-demo-$(date +%s)"
API_PORT=18093 WEB_PORT=14193 docker compose -p "$DEMO_PROJECT" up --build --wait

api=http://localhost:18093
curl -fsS "$api/health"
printf '\n'

transfer=$(curl -sS --fail-with-body -D /dev/stderr "$api/transfers" \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"recipientId":1,"amount":100.00}')
printf '%s\n' "$transfer" | python3 -m json.tool
transfer_id=$(printf '%s\n' "$transfer" | python3 -c 'import json, sys; print(json.load(sys.stdin)["id"])')

curl -sS -w '\nHTTP %{http_code}\n' "$api/transfers" \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"recipientId":1,"amount":9.99}'

curl -sS --fail-with-body -w '\nHTTP %{http_code}\n' \
  -X PATCH "$api/transfers/$transfer_id/cancel"

docker compose -p "$DEMO_PROJECT" exec -T db sh -c \
  'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database/queries.sql
```

1. Confirm the service is healthy. The [React workspace](http://localhost:14193) shows the selected account’s transfer totals and recent activity.
2. Show the HTTP 201 response for the USD 100.00 transfer. It starts as `PENDING`, with a USD 3.00 fee and a USD 103.00 total.
3. Show that USD 9.99 returns HTTP 400 with the allowed amount range, then cancel the valid transfer and show its `CANCELLED` status.
4. Walk through the SQL results in order. Point out the older pending transfers, the monthly totals ranked by amount, and Kuda Ncube, who has never sent a transfer.
5. Explain why the transfer has a composite foreign key on `(customer_id, recipient_id)`. PostgreSQL enforces recipient ownership even when a write comes from outside the API.

Remove the rehearsal project and its sample data when finished.

```sh
docker compose -p "$DEMO_PROJECT" down --volumes
```

## What I would do next

I would add authentication and restrict transfers and saved recipients to the signed-in customer. The demo account selector loads the seeded customer and recipient records from PostgreSQL.
