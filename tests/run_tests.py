"""Run the real page in headless Chrome or Edge, both from a file and on localhost."""
import functools
import http.server
import json
import os
import pathlib
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = [
    os.environ.get("BROWSER"),
    "google-chrome", "chromium", "chromium-browser", "msedge",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]

browser = next((found for name in BROWSERS if name and (found := shutil.which(name))), None)
if not browser:
    sys.exit("No Chrome or Edge found. Set BROWSER to its path.")


def run_browser(url, profile):
    flags = ["--headless=new", "--disable-gpu", f"--user-data-dir={profile}",
             "--window-size=1200,800", "--enable-logging=stderr",
             "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
    if os.environ.get("CI"):
        flags.append("--no-sandbox")
    # Results arrive as console lines. Real time, because a fake camera stalls on virtual time.
    process = subprocess.Popen([browser, *flags, url], stdout=subprocess.DEVNULL,
                               stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    watchdog = threading.Timer(90, process.kill)
    watchdog.start()
    results, done = [], False
    try:
        for line in process.stderr:
            found = re.search(r'CONSOLE.*?"((?:PASS|FAIL) .*?|DONE)", source', line)
            if not found:
                continue
            if found[1] == "DONE":
                done = True
                break
            results.append(found[1])
            print(found[1], flush=True)
    finally:
        watchdog.cancel()
        process.kill()
        process.wait()
    return done and bool(results) and all(line.startswith("PASS") for line in results)


# Serve the real app at a subpath, the way GitHub Pages does. The controller outside
# that scope can drop the app's network connection and publish a synthetic new release.
class PwaHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def handle(self):
        # Ending the isolated browser or dropping its connection may reset the socket.
        try:
            super().handle()
        except (ConnectionResetError, BrokenPipeError):
            pass

    def send_bytes(self, data, mime, status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/test-state":
            self.send_error(404)
            return
        state = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.offline = state["offline"]
        self.server.release = state["release"]
        self.send_bytes(b"OK", "text/plain")

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path.startswith("/app/"):
            if self.server.offline:
                # A dropped network connection, not a successful HTTP error response.
                self.close_connection = True
                self.connection.shutdown(socket.SHUT_RDWR)
                return
            name = path.removeprefix("/app/") or "index.html"
            if name == "not-in-shell.txt":
                self.send_bytes(b"Network only", "text/plain")
                return
            asset = (ROOT / name).resolve()
            if not asset.is_relative_to(ROOT) or not asset.is_file():
                self.send_error(404)
                return
            if name == "sw.js" and self.server.release:
                source = asset.read_text(encoding="utf-8")
                source = re.sub(r'const VERSION = "[^"]+";', 'const VERSION = "test-release";', source)
                self.send_bytes(source.encode("utf-8"), "text/javascript")
                return
            if name == "index.html" and self.server.release:
                source = asset.read_text(encoding="utf-8")
                source = source.replace("<title>Jm Teleprompter</title>", "<title>Updated Teleprompter</title>")
                self.send_bytes(source.encode("utf-8"), "text/html")
                return
            if self.headers.get("Range") and name == "assets/media/demo.mp4":
                self.send_bytes(asset.read_bytes()[:16], "video/mp4", 206)
                return
            self.path = "/" + name
        elif path not in ("/tests/pwa-tests.html", "/tests/pwa-tests.js"):
            self.send_error(404)
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


page = (ROOT / "index.html").read_text(encoding="utf-8")
page = page.replace("<head>", f'<head>\n<base href="{ROOT.as_uri()}/">')
page = page.replace("</body>", '<script src="tests/tests.js" defer></script>\n</body>')

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
    test_page = pathlib.Path(temp, "test.html")
    test_page.write_text(page, encoding="utf-8")
    file_ok = run_browser(test_page.as_uri(), pathlib.Path(temp, "file-profile"))
    handler = functools.partial(PwaHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        server.offline = server.release = False
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            pwa_ok = run_browser(f"http://127.0.0.1:{server.server_port}/tests/pwa-tests.html",
                                 pathlib.Path(temp, "pwa-profile"))
        finally:
            server.shutdown()

if not file_ok or not pwa_ok:
    sys.exit("Tests failed or did not finish.")
