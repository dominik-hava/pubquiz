"""Local server for the quiz app. Standard library only: python3 server.py [--open]

Serves the built app from dist/, quiz files from quizzes/ and a small API for the builder:

    GET  /api/quizzes                      list of quiz files
    PUT  /api/quizzes/<file>.toml          save a quiz (?new=1 refuses to overwrite)
    POST /api/media/<quiz>/<file name>     upload a media file into quizzes/<quiz>/

It listens only on this computer. Writes also need the X-Pubquiz header and a localhost
Host header, so a web page open in the browser can't change files through it.
"""

import http.server
import json
import mimetypes
import os
import re
import sys
import urllib.parse
import webbrowser
from functools import partial

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(ROOT, "dist")
QUIZZES_DIR = os.path.join(ROOT, "quizzes")
HOST = "127.0.0.1"
FIRST_PORT = int(os.environ.get("PORT", 8000))

MAX_QUIZ_BYTES = 5 * 1024 * 1024
MAX_MEDIA_BYTES = 1024 * 1024 * 1024
QUIZ_FILE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,80}\.toml$")
QUIZ_FOLDER_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$")
MEDIA_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".mp3", ".m4a", ".wav", ".ogg", ".mp4", ".webm", ".mov"}

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/plain", ".toml")
mimetypes.add_type("font/woff2", ".woff2")


def is_inside(path, folder):
    return path == folder or path.startswith(folder + os.sep)


def safe_media_name(name):
    base, extension = os.path.splitext(os.path.basename(name))
    base = re.sub(r"[^A-Za-z0-9_-]+", "-", base).strip("-").lower() or "soubor"
    return base[:60], extension.lower()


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


class QuizRequestHandler(http.server.SimpleHTTPRequestHandler):
    range_length = None

    def translate_path(self, path):
        clean = urllib.parse.unquote(path.split("?", 1)[0].split("#", 1)[0])
        if clean == "/quizzes" or clean.startswith("/quizzes/"):
            base, relative = QUIZZES_DIR, clean[len("/quizzes"):]
        else:
            base, relative = DIST_DIR, clean

        full_path = os.path.normpath(os.path.join(base, relative.lstrip("/")))
        if not is_inside(full_path, base):
            return os.path.join(base, "__not_found__")
        return full_path

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def log_message(self, format, *args):
        pass

    # --- reading ---

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path == "/api/quizzes":
            self.send_json(200, {"files": list_quiz_files()})
            return
        if path == "/" and not os.path.exists(os.path.join(DIST_DIR, "index.html")):
            self.send_text(500, "Aplikace není sestavená. Spusť ve složce projektu: npm install && npm run build")
            return
        super().do_GET()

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

    # --- writing ---

    def do_PUT(self):
        if not self.write_allowed():
            return
        url = urllib.parse.urlparse(self.path)
        match = re.fullmatch(r"/api/quizzes/([^/]+)", url.path)
        if not match:
            self.send_json(404, {"error": "Neznámá adresa."})
            return

        file_name = urllib.parse.unquote(match.group(1))
        if not QUIZ_FILE_NAME.match(file_name):
            self.send_json(400, {"error": "Název souboru smí obsahovat jen písmena bez diakritiky, číslice, - a _ a musí končit .toml."})
            return

        target = os.path.join(QUIZZES_DIR, file_name)
        must_be_new = "new=1" in url.query
        if must_be_new and os.path.exists(target):
            self.send_json(409, {"error": f"Kvíz {file_name} už existuje."})
            return

        body = self.read_body(MAX_QUIZ_BYTES)
        if body is None:
            return
        try:
            body.decode("utf-8")
        except UnicodeDecodeError:
            self.send_json(400, {"error": "Soubor musí být v UTF-8."})
            return

        os.makedirs(QUIZZES_DIR, exist_ok=True)
        temporary = target + ".tmp"
        with open(temporary, "wb") as file:
            file.write(body)
        os.replace(temporary, target)
        self.send_json(200, {"file": file_name})

    def do_POST(self):
        if not self.write_allowed():
            return
        match = re.fullmatch(r"/api/media/([^/]+)/([^/]+)", urllib.parse.urlparse(self.path).path)
        if not match:
            self.send_json(404, {"error": "Neznámá adresa."})
            return

        folder = urllib.parse.unquote(match.group(1))
        if not QUIZ_FOLDER_NAME.match(folder):
            self.send_json(400, {"error": "Neplatný název složky kvízu."})
            return

        base, extension = safe_media_name(urllib.parse.unquote(match.group(2)))
        if extension not in MEDIA_EXTENSIONS:
            self.send_json(400, {"error": f"Tenhle typ souboru nejde nahrát ({extension or 'bez přípony'})."})
            return

        body = self.read_body(MAX_MEDIA_BYTES)
        if body is None:
            return

        target_folder = os.path.join(QUIZZES_DIR, folder)
        os.makedirs(target_folder, exist_ok=True)
        name = base + extension
        counter = 2
        while os.path.exists(os.path.join(target_folder, name)):
            name = f"{base}-{counter}{extension}"
            counter += 1

        with open(os.path.join(target_folder, name), "wb") as file:
            file.write(body)
        self.send_json(200, {"file": f"{folder}/{name}"})

    def write_allowed(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        origin = self.headers.get("Origin")
        origin_host = urllib.parse.urlparse(origin).hostname if origin else None
        local_names = {"localhost", "127.0.0.1"}

        if host not in local_names or (origin and origin_host not in local_names):
            self.send_json(403, {"error": "Zápis je povolený jen z tohoto počítače."})
            return False
        if self.headers.get("X-Pubquiz") != "1":
            self.send_json(403, {"error": "Chybí hlavička X-Pubquiz."})
            return False
        return True

    def read_body(self, limit):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            self.send_json(400, {"error": "Prázdný požadavek."})
            return None
        if length > limit:
            self.send_json(413, {"error": "Soubor je moc velký."})
            return None
        return self.rfile.read(length)

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_text(self, status, text):
        body = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def list_quiz_files():
    if not os.path.isdir(QUIZZES_DIR):
        return []
    names = [name for name in os.listdir(QUIZZES_DIR) if name.lower().endswith(".toml") and not name.startswith(".")]
    return sorted(names, key=str.lower)


def start_server():
    handler = partial(QuizRequestHandler, directory=DIST_DIR)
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
