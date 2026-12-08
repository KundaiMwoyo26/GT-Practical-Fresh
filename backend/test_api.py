"""Exercise the running transfer API against the Compose sample database."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from decimal import Decimal
import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class Api:
    def __init__(self, base_url):
        self.base_url = base_url.rstrip("/")

    def request(self, method, path, body=None):
        data = None if body is None else json.dumps(body).encode()
        headers = {} if data is None else {"Content-Type": "application/json"}
        request = Request(self.base_url + path, data=data, headers=headers, method=method)
        try:
            response = urlopen(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, json.load(response, parse_float=Decimal)

    def expect(self, status, method, path, body=None):
        actual, headers, payload = self.request(method, path, body)
        assert actual == status, f"{method} {path}: expected HTTP {status}, got {actual}: {payload}"
        return headers, payload


def run(api):
    _, health = api.expect(200, "GET", "/health")
    assert health == {"status": "ok"}, health

    _, directory = api.expect(200, "GET", "/customers")
    assert {
        (customer["id"], customer["name"]): {recipient["name"] for recipient in customer["recipients"]}
        for customer in directory
    } == {
        (1, "Rudo Moyo"): {"Nyasha Moyo", "Tendai Moyo"},
        (2, "Tariro Dube"): {"Farai Dube"},
        (3, "Kuda Ncube"): {"Shingai Ncube"},
    }, directory

    history_path = "/customers/1/transfers"
    _, first_history = api.expect(200, "GET", history_path)
    _, second_history = api.expect(200, "GET", "/customers/2/transfers")
    first_recipient = next(recipient for recipient in directory[0]["recipients"] if recipient["name"] == "Nyasha Moyo")
    request = {"customerId": 1, "recipientId": first_recipient["id"], "amount": 67.50}

    invalid_cases = [
        ({**request, "customerId": 999999}, "existing customer"),
        ({**request, "customerId": 1.5}, "positive integer"),
        ({**request, "recipientId": second_history[0]["recipientId"]}, "belonging to this customer"),
        ({**request, "amount": 9.99}, "between 10.00 and 1000.00"),
        ({**request, "amount": 1000.01}, "between 10.00 and 1000.00"),
        ({**request, "amount": 10.001}, "representable to the cent"),
        ({"customerId": 1, "recipientId": request["recipientId"]}, "amount must be"),
        ({**request, "amount": "invalid"}, "numeric"),
    ]
    for invalid, message_fragment in invalid_cases:
        _, error = api.expect(400, "POST", "/transfers", invalid)
        assert message_fragment in error["message"], error

    _, history_after_invalid = api.expect(200, "GET", history_path)
    assert history_after_invalid == first_history, history_after_invalid

    headers, created = api.expect(201, "POST", "/transfers", request)
    path = f"/transfers/{created['id']}"
    assert headers["Location"] == path, headers
    for field, expected in {
        **request,
        "amount": Decimal("67.50"),
        "fee": Decimal("2.03"),
        "total": Decimal("69.53"),
        "status": "PENDING",
    }.items():
        assert created[field] == expected, created

    _, found = api.expect(200, "GET", path)
    assert found == created, found
    api.expect(404, "GET", "/transfers/999999")
    api.expect(404, "PATCH", "/transfers/999999/cancel")

    _, second = api.expect(201, "POST", "/transfers", {**request, "amount": 10})
    assert second["fee"] == Decimal("2.00"), second
    _, history = api.expect(200, "GET", history_path)
    assert all(transfer["customerId"] == 1 for transfer in history), history
    ordering = [(datetime.fromisoformat(transfer["createdAt"]), transfer["id"]) for transfer in history]
    assert ordering == sorted(ordering, reverse=True), history
    assert [transfer["id"] for transfer in history[:2]] == [second["id"], created["id"]], history

    with ThreadPoolExecutor(max_workers=2) as pool:
        cancellations = [pool.submit(api.request, "PATCH", path + "/cancel") for _ in range(2)]
        results = {status: payload for status, _, payload in (job.result() for job in cancellations)}
    assert set(results) == {200, 409}, results
    assert results[200] == {**created, "status": "CANCELLED"}, results[200]
    assert "Only PENDING" in results[409]["message"], results[409]
    _, cancelled = api.expect(200, "GET", path)
    assert cancelled == results[200], cancelled

    _, pending = api.expect(200, "GET", history_path + "?status=PENDING")
    assert pending and all(transfer["status"] == "PENDING" for transfer in pending), pending
    assert second in pending, pending
    _, cancelled_history = api.expect(200, "GET", history_path + "?status=CANCELLED")
    assert cancelled in cancelled_history, cancelled_history
    api.expect(400, "GET", history_path + "?status=INVALID")
    _, empty = api.expect(200, "GET", "/customers/999999/transfers")
    assert empty == [], empty


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://localhost:8080")
    run(Api(parser.parse_args().base_url))
    print("Task 3 passed: API validation, persistence, concurrent cancellation, and history")
