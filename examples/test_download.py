"""`download` asks again when a server is busy, and only then."""

import io
import unittest
import urllib.error
from unittest import mock

import download as fetching
from download import WAITS, download

URL = "https://example.test/dump"


class DownloadTests(unittest.TestCase):
    def serve(self, *answers):
        """The server's answers in turn: a status to fail with, an error, or a body."""
        def answer(one):
            return urllib.error.HTTPError(URL, one, "", {}, None) if isinstance(one, int) else one if isinstance(one, Exception) else io.BytesIO(one)
        self.asked = self.enterContext(mock.patch.object(fetching.urllib.request, "urlopen", side_effect=[answer(one) for one in answers]))
        self.slept = self.enterContext(mock.patch.object(fetching.time, "sleep"))
        self.enterContext(mock.patch("builtins.print"))

    def test_a_busy_server_is_asked_again(self):
        self.serve(503, 429, urllib.error.URLError("reset"), b"dump")
        self.assertEqual(download(URL), b"dump")
        self.assertEqual([call.args[0] for call in self.slept.call_args_list], list(WAITS[:3]))

    def test_a_file_that_is_not_there_is_not_asked_for_again(self):
        self.serve(404, b"never")
        with self.assertRaises(urllib.error.HTTPError):
            download(URL)
        self.assertEqual(self.asked.call_count, 1)

    def test_it_gives_up(self):
        self.serve(*[503] * (len(WAITS) + 1))
        with self.assertRaises(urllib.error.HTTPError):
            download(URL)
        self.assertEqual(self.asked.call_count, len(WAITS) + 1)


if __name__ == "__main__":
    unittest.main()
