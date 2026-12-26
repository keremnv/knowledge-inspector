"""Fetch a pinned file, asking again when the server is only busy.

GitHub's file server answers 503 or 429 now and then. What was fetched is
checked by its SHA-256 in the script that asked for it, not here.
"""

import time
import urllib.error
import urllib.request

WAITS = (2, 5, 15, 30)  # seconds before the second, third, fourth and fifth try


def download(url: str) -> bytes:
    for wait in (*WAITS, None):
        try:
            with urllib.request.urlopen(url, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as failure:
            # Anything else, such as 404, will be the same however often it is asked.
            if wait is None or failure.code != 429 and failure.code < 500:
                raise
            said = f"HTTP {failure.code}"
        except OSError as failure:  # no connection, or one that broke off
            if wait is None:
                raise
            said = str(failure)
        print(f"{url}: {said}; again in {wait} s", flush=True)
        time.sleep(wait)
    raise AssertionError("unreachable")
