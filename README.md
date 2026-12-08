# GT-Practical

Wiremit transfers service for the Graduate Trainee engineering practical. The focus is a well-validated API, accurate USD fee calculations, and a setup reviewers can reproduce locally.

## Project layout

| Path | Planned contents |
| --- | --- |
| `database/` | PostgreSQL `schema.sql`, `seed.sql`, and `queries.sql` |
| `backend/` | Java API with Spring Boot, Maven, and JUnit tests |
| `frontend/` | Optional demo using HTML, CSS, and JavaScript |
| `.github/workflows/` | GitHub Actions workflow that runs the tests on pushes |
| Repository root | Docker Compose configuration and `.env.example` |

## Task order

1. Create the PostgreSQL schema, seed it with fictional data, and verify the three reporting queries.
2. Implement and test the 3% fee with its USD 2.00 minimum. Use `BigDecimal` for amounts, fees, and totals.
3. Implement the health, create, lookup, cancel, and customer history endpoints. Add automated endpoint tests, including invalid input.
4. Package the API and database with Docker Compose, add CI, and document how to run the service and tests.
5. Rehearse a fresh start, a valid transfer, an invalid transfer, cancellation, and the query results for the presentation.

Only the project structure is in place. Implementation starts with the database.
