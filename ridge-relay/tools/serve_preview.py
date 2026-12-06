"""Serve the lab at its usual URLs and revalidate the map on each visit."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


LAB = Path(__file__).resolve().parents[2]


class PreviewServer(ThreadingHTTPServer):
    # The startup scripts and registered plates arrive in a burst, especially
    # on a cold browser. Windows can refuse connections beyond the default five.
    request_queue_size = 64


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        if urlsplit(self.path).path.startswith("/ridge-relay/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    with PreviewServer(("127.0.0.1", args.port), partial(PreviewHandler, directory=LAB)) as server:
        server.serve_forever()
