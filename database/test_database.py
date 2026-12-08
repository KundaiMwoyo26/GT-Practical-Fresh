"""Run the Task 1 SQL against the PostgreSQL service using isolated fixtures."""

import csv
from decimal import Decimal
from pathlib import Path
import subprocess
from uuid import uuid4


DATABASE = Path(__file__).resolve().parent


def main():
    schema = f"test_database_{uuid4().hex}"
    queries = [query.strip() for query in (DATABASE / "queries.sql").read_text().split(";") if query.strip()]
    pending, monthly, never_sent = queries
    cases = (DATABASE / "test_cases.sql").read_text()
    cases = cases.replace("-- QUERY_PENDING", pending + ";")
    cases = cases.replace("-- QUERY_MONTHLY", monthly + ";")
    cases = cases.replace("-- QUERY_NEVER_SENT", never_sent + ";")

    script = "\n".join([
        "BEGIN;",
        "SET LOCAL TIME ZONE 'UTC';",
        f"CREATE SCHEMA {schema};",
        f"SET LOCAL search_path TO {schema};",
        (DATABASE / "schema.sql").read_text(),
        (DATABASE / "seed.sql").read_text(),
        cases,
        "ROLLBACK;",
    ])
    result = subprocess.run(
        ["docker", "compose", "exec", "-T", "db", "sh", "-c",
         'exec psql -X -q --csv -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
        cwd=DATABASE.parent, input=script, text=True, stdout=subprocess.PIPE, check=True,
    )

    reports = {}
    for line in result.stdout.splitlines():
        if line.startswith("REPORT "):
            name = line.removeprefix("REPORT ")
            reports[name] = []
        else:
            reports[name].append(line)

    def rows(name):
        return list(csv.DictReader(reports[name]))

    expect("empty pending report", rows("empty-pending"), [])
    expect("empty monthly report", rows("empty-monthly"), [])
    expect("all customers with no transfers", [row["customer_id"] for row in rows("everyone-never-sent")],
           ["1", "2", "3", "4", "5", "6"])
    pending_rows = [(row["transfer_id"], row["customer_name"], row["recipient_name"])
                    for row in rows("pending")]
    expect("strict one-hour cutoff, status, names, and ordering", pending_rows, [
        ("106", "Bob", "Bob Recipient"),
        ("104", "Alice", "Alice Recipient"),
        ("105", "Alice", "Alice Recipient"),
    ])
    monthly_rows = [(row["customer_id"], row["customer_name"], Decimal(row["total_amount"]),
                     Decimal(row["total_fees"])) for row in rows("monthly")]
    expect("Harare month boundaries, fee sums, statuses, and ranking", monthly_rows, [
        ("2", "Bob", Decimal("500.00"), Decimal("15.00")),
        ("1", "Alice", Decimal("185.00"), Decimal("9.00")),
        ("5", "Eve", Decimal("185.00"), Decimal("5.55")),
    ])
    expect("customers with no transfers across all dates", rows("never-sent"), [
        {"customer_id": "3", "customer_name": "Carol"},
        {"customer_id": "4", "customer_name": "Dan"},
    ])
    expect("no customers without transfers", rows("no-never-sent"), [])
    print("Task 1 passed: sample data, database constraints, and three reports")


def expect(description, actual, expected):
    if actual != expected:
        raise AssertionError(f"{description}: expected {expected!r}, got {actual!r}")


if __name__ == "__main__":
    main()
