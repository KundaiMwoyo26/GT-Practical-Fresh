# GT-Practical

Wiremit transfers service for the Graduate Trainee engineering practical. The focus is a well-validated API, accurate USD fee calculations, and a setup reviewers can reproduce locally.

## Project layout

| Path | Planned contents |
| --- | --- |
| `database/` | PostgreSQL `schema.sql`, `seed.sql`, and `queries.sql` |
| `backend/` | Java 25 API with Spring Boot, Maven, and JUnit tests |
| `frontend/` | React demo built with Vite |
| `.github/workflows/` | GitHub Actions workflow that runs the tests on pushes |
| Repository root | Docker Compose configuration and `.env.example` |

## Run locally

With Docker running, start PostgreSQL, the API, and the React frontend from the repository root.

```sh
docker compose up --build --wait
```

Open [the React app](http://localhost:4173) when the command completes. Compose checks the full chain through `/api/health`, and the page displays its status. You can also call the API directly.

```sh
curl --fail http://localhost:8080/health
```

A healthy API returns `{"status":"ok"}`. If it cannot reach PostgreSQL, it returns HTTP 503. The Compose defaults are for local use. Copy `.env.example` to `.env` before the first run if you want to change the database credentials or published ports. Use `docker compose down` to stop the services and retain database data.

## Build and test

```sh
docker compose build backend frontend
```

The backend build runs the JUnit tests, and the frontend build checks that Vite can produce a production bundle. GitHub Actions runs the same builds on every push.

For frontend development, leave the Compose stack running and start Vite from `frontend/` with `npm ci` followed by `npm run dev -- --port 5174`. Vite sends `/api` requests to `http://localhost:8080` by default. Set `API_TARGET` if you change the API port.

## Task 1 database

On a new PostgreSQL volume, Compose loads `database/schema.sql` and `database/seed.sql`. The seed contains three fictional customers, four recipients, and ten transfers across all four statuses. If you have an empty volume from the original scaffold, start the stack with the updated Compose file, then load the schema and seed once in a single transaction.

```sh
docker compose exec -T db sh -c 'exec psql -X -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/01-schema.sql -f /docker-entrypoint-initdb.d/02-seed.sql'
```

To run all three reports and the automated database tests, use these commands from the repository root.

```sh
docker compose exec -T db sh -c 'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database/queries.sql
python3 database/test_database.py
```

The tests run against PostgreSQL in a temporary schema that is rolled back. CI runs the same tests. The monthly report uses Harare calendar boundaries and totals all transfer statuses. It returns customers with transfers recorded in that month. The pending report uses a strict cutoff, so a transfer exactly one hour old is excluded. Amounts must be representable to the cent, and fees round to the nearest cent with half cents rounded up.

## Task order

1. Create the PostgreSQL schema, seed it with fictional data, and verify the three reporting queries.
2. Implement and test the 3% fee with its USD 2.00 minimum. Use `BigDecimal` for amounts, fees, and totals.
3. Implement the health, create, lookup, cancel, and customer history endpoints. Add automated endpoint tests, including invalid input.
4. Package the API and database with Docker Compose, add CI, and document how to run the service and tests.
5. Rehearse a fresh start, a valid transfer, an invalid transfer, cancellation, and the query results for the presentation.

The local stack, database schema, sample data, reporting queries, and health endpoint are in place. The Java fee calculator and transfer endpoints are pending.
