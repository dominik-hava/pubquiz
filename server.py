"""Local web server for the quiz. Standard library only: python3 server.py [--open]

Same as `python3 -m http.server`, plus range requests (so audio and video can start
in the middle of a file), no caching, and it listens only on this computer.
"""

import http.server
import mimetypes
import os
import re
import sys
import webbrowser
from functools import partial

ROOT = os.path.dirname(os.path.abspath(__file__))
HOST = "127.0.0.1"
FIRST_PORT = int(os.environ.get("PORT", 8000))

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/plain", ".toml")
mimetypes.add_type("font/woff2", ".woff2")


class QuizRequestHandler(http.server.SimpleHTTPRequestHandler):
    range_length = None

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def send_head(self):
        range_header = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not range_header or os.path.isdir(path):
            self.range_length = None
            return super().send_head()

        try:
            file = open(path, "rb")
        except OSError:
            self.send_error(404, "Nenalezeno")
            return None

        size = os.fstat(file.fileno()).st_size
        start, end = parse_range(range_header, size)
        if start is None:
            file.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return None

        file.seek(start)
        self.range_length = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(self.range_length))
        self.end_headers()
        return file

    def copyfile(self, source, destination):
        if self.range_length is None:
            super().copyfile(source, destination)
            return

        remaining = self.range_length
        while remaining > 0:
            chunk = source.read(min(64 * 1024, remaining))
            if not chunk:
                break
            destination.write(chunk)
            remaining -= len(chunk)

    def log_message(self, format, *args):
        pass


def parse_range(header, size):
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", header.strip())
    if not match or (match.group(1) == "" and match.group(2) == ""):
        return None, None

    if match.group(1) == "":
        start = max(0, size - int(match.group(2)))
        end = size - 1
    else:
        start = int(match.group(1))
        end = int(match.group(2)) if match.group(2) else size - 1

    end = min(end, size - 1)
    if start > end:
        return None, None
    return start, end


def start_server():
    handler = partial(QuizRequestHandler, directory=ROOT)
    port = FIRST_PORT
    while True:
        try:
            server = http.server.ThreadingHTTPServer((HOST, port), handler)
            break
        except OSError:
            port += 1

    url = f"http://localhost:{port}/"
    print(f"Pub kvíz běží na {url}")
    print("Ukončíš ho klávesami Ctrl+C.")
    if "--open" in sys.argv:
        webbrowser.open(url)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    start_server()
