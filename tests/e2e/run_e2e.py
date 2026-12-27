"""End-to-end tests with real clicks and keys, in real Chrome and Edge.

    pip install playwright          (uses the Chrome and Edge already installed)
    python tests/e2e/run_e2e.py

Separate from tests/run_tests.py, so the app and its main tests need no dependencies.
Windows open on screen: a hidden or minimised tab only behaves like one in a real window.
"""
import functools
import http.server
import os
import shutil
import socket
import subprocess
import pathlib
import sys
import tempfile
import threading
import traceback

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
CHANNELS = sys.argv[1:] or ["chrome", "msedge"]
BROWSERS = {
    "chrome": ["google-chrome", r"C:\Program Files\Google\Chrome\Application\chrome.exe",
               "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"],
    "msedge": ["microsoft-edge", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
               "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"],
}
FAKE_MEDIA = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
LONG = "\n\n".join(["A line of the speech that is long enough to wrap on screen."] * 40)
results = []


def ok(name, value):
    results.append(bool(value))
    print(("PASS " if value else "FAIL ") + name, flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def load(page, text=LONG):
    page.evaluate("text => useText(text)", text)


def core(page, url):
    page.goto(url)
    if url.startswith("file:"):
        ok("first visit shows the welcome panel", page.is_visible("#welcome"))
        page.click('#welcome [data-action="sample"]')
    else:
        page.wait_for_function("ready")
    ok("a first visit ends with a sample script", not page.is_visible("#welcome") and "sample script" in page.inner_text("#speech"))
    load(page)
    page.click("#play-button")
    ok("Play counts down first", page.inner_text("#countdown") == "3")
    page.wait_for_function("playing", timeout=6000)
    start = page.evaluate("position")
    page.wait_for_timeout(1000)
    ok("the script scrolls", page.evaluate("position") < start)
    page.keyboard.press("Space")
    ok("Space pauses", not page.evaluate("playing"))
    speed, size = page.evaluate("+speed.value"), page.evaluate("fontSize")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("Equal")
    ok("keys change speed and text size", page.evaluate("+speed.value") > speed and page.evaluate("fontSize") > size)
    page.keyboard.press("KeyR")
    ok("R starts again", page.evaluate("position === startPos()"))

    page.click('.dock [data-action="paste"]')
    page.fill("#editor-text", "typed then escaped")
    page.keyboard.press("Escape")
    page.click('.dock [data-action="paste"]')
    ok("Escape keeps the typed text", page.input_value("#editor-text") == "typed then escaped")
    page.fill("#editor-text", "Pasted words.")
    page.click('#editor button[value="use"]')
    page.wait_for_function("speech.textContent === 'Pasted words.'")  # the dialog closes a moment later
    page.reload()
    ok("a pasted script is remembered after reload", page.inner_text("#speech") == "Pasted words.")
    page.set_input_files("#file-input", files=[{"name": "talk.md", "mimeType": "text/markdown",
                                                "buffer": b"# Title\n\nSome **bold** words."}])
    page.wait_for_function("speech.textContent.startsWith('Title')")
    ok("a Markdown file opens without its symbols", "**" not in page.inner_text("#speech"))
    page.click('.dock [data-action="mirror"]')
    page.reload()
    ok("mirror is remembered", page.evaluate("document.body.classList.contains('mirror')"))
    page.click('.dock [data-action="mirror"]')
    page.select_option("#language", "pt-BR")
    ok("Portuguese applies", page.inner_text("#editor button[value=cancel]") != "Cancel"
       and page.get_attribute("html", "lang") == "pt-BR")
    page.select_option("#language", "en")
    page.click("#share-button")
    ok("the share panel opens with links", page.is_visible("#share")
       and page.get_attribute('[data-network="x"]', "href").startswith("https://"))
    page.keyboard.press("Escape")

    load(page)
    for button, label in (("#camera-button", "video"), ("#mic-button", "voice")):
        page.click(button)
        page.wait_for_selector("#record-button:visible")
        page.click("#record-button")
        page.wait_for_function("recorder && recorder.state === 'recording'", timeout=8000)
        page.wait_for_timeout(1500)
        page.click("#record-button")
        page.wait_for_selector("#take[open]")
        with page.expect_download() as download:
            page.click("#take-save")
        ok(f"a {label} take records and downloads", pathlib.Path(download.value.path()).stat().st_size > 1000)
        page.click(button)
        page.evaluate("deleteTake()")

    page.set_viewport_size({"width": 390, "height": 760})
    box = page.locator(".dock").bounding_box()
    ok("the toolbar fits a narrow screen", box["x"] >= 0 and box["x"] + box["width"] <= 390)
    page.evaluate("toast('Script loaded', () => {})")
    page.click("#undo-button", timeout=3000)
    ok("Undo is clickable on a narrow screen", not page.is_visible("#toast"))
    page.set_viewport_size({"width": 1200, "height": 800})


class Tab:
    """The app in a browser we started ourselves, so it can really become hidden."""

    def __init__(self, playwright, port):
        self.playwright, self.port = playwright, port
        self.attach()

    def attach(self):
        self.browser = self.playwright.chromium.connect_over_cdp(f"http://127.0.0.1:{self.port}", no_defaults=True)
        self.context = self.browser.contexts[0]
        self.page = next(page for page in self.context.pages if page.url != "about:blank" or len(self.context.pages) == 1)

    def while_minimised(self, seconds):
        """Minimise the window and return what the page saw meanwhile. Playwright keeps a page it is
        attached to looking visible, so detach, let the page take notes, then attach again."""
        self.page.evaluate("""() => {
            window.notes = [];
            window.noting = setInterval(() => notes.push({ at: performance.now() / 1000, hidden: document.hidden,
                position, draws: window.draws || 0, awake: !!wakeLock && !wakeLock.released }), 500);
        }""")
        session = self.context.new_cdp_session(self.page)
        window = session.send("Browser.getWindowForTarget")["windowId"]
        session.send("Browser.setWindowBounds", {"windowId": window, "bounds": {"windowState": "minimized"}})
        self.browser.close()  # detaches only: the browser is ours and keeps running
        threading.Event().wait(seconds)
        self.attach()
        notes = self.page.evaluate("() => { clearInterval(noting); return notes; }")
        session = self.context.new_cdp_session(self.page)
        session.send("Browser.setWindowBounds", {"windowId": window, "bounds": {"windowState": "normal"}})
        return [note for note in notes if note["hidden"]][1:]  # the first may straddle the switch


def open_floating(context, page):
    with context.expect_page() as opened:
        page.click("#popout-button")
    floating = opened.value
    floating.wait_for_selector(".popout-bar button")
    page.wait_for_timeout(500)
    return floating


def per_second(notes, key):
    if len(notes) < 2:
        return 0
    return abs(notes[-1][key] - notes[0][key]) / (notes[-1]["at"] - notes[0]["at"])


def floating_window(tab, url):
    context, page = tab.context, tab.page
    page.goto(url)
    load(page)
    page.evaluate("setLanguage('en'); deleteTake()")
    floating = open_floating(context, page)
    ok("the floating window opens with the script", floating.inner_text(".popout-speech").startswith("A line"))
    ok("it uses the app's styles and font", floating.evaluate(
        "getComputedStyle(document.querySelector('.popout-speech')).fontWeight === '700'"
        " && document.fonts.check('700 20px \"Atkinson Hyperlegible\"')"))

    floating.click('[data-pop="toggle"]')
    ok("its Play button starts the countdown", floating.inner_text(".popout-count") == "3")
    page.wait_for_function("playing", timeout=6000)
    floating.click('[data-pop="toggle"]')
    ok("its Pause button pauses", not page.evaluate("playing"))
    speed, size = page.evaluate("+speed.value"), page.evaluate("fontSize")
    floating.click('[data-pop="faster"]')
    floating.click('[data-pop="bigger"]')
    ok("its speed and size buttons work", page.evaluate("+speed.value") > speed and page.evaluate("fontSize") > size)
    floating.keyboard.press("Space")
    ok("Space in it starts the script", page.evaluate("playing || !!countTimer"))
    floating.keyboard.press("Space")
    page.click("#share-button")
    floating.keyboard.press("Space")
    ok("its keys still work while a dialog is open in the tab", page.evaluate("playing || !!countTimer"))
    page.evaluate("pause(); document.getElementById('share').close()")

    page.evaluate("restart(); run()")
    notes = tab.while_minimised(5)
    context, page = tab.context, tab.page
    ok("the tab really is hidden", len(notes) >= 2)
    speed = page.evaluate("+speed.value")
    ok("scrolling keeps its speed behind a minimised window", 0.8 * speed < per_second(notes, "position") < 1.2 * speed)
    ok("the screen is kept on while the tab is hidden", bool(notes) and notes[-1]["awake"])
    page.evaluate("pause()")

    # subtitles are drawn by the app, so the recording must keep drawing while the tab is away
    page.click("#camera-button")
    page.wait_for_selector("#record-button:visible")
    if page.get_attribute("#subtitle-button", "aria-pressed") != "true":
        page.click("#subtitle-button")
    page.evaluate("""() => {
        window.draws = 0;
        const draw = overlay.drawFrame.bind(overlay);
        overlay.drawFrame = (...args) => { window.draws++; draw(...args); };
    }""")
    page.click("#record-button")
    page.wait_for_function("recorder && recorder.state === 'recording'", timeout=8000)
    notes = tab.while_minimised(6)
    context, page = tab.context, tab.page
    rate = per_second(notes, "draws")
    ok(f"a subtitled recording keeps its frame rate while hidden ({rate:.0f} a second)", rate > 20)
    page.evaluate("pause(); stopRecording()")
    page.wait_for_selector("#take[open]")
    page.evaluate("deleteTake(); turnOff(); document.getElementById('subtitle-button').click()")

    page.evaluate("restart(); run()")
    page.evaluate("popout.window.close()")  # what the window's own X does
    page.wait_for_function("!popout.window")
    ok("closing the floating window pauses", not page.evaluate("playing"))
    page.click("#popout-button", click_count=2)
    page.wait_for_timeout(1500)
    ok("a double click leaves one working window", page.evaluate(
        "!popout.window || (!popout.window.closed && !!popout.window.document.querySelector('.popout-bar'))"))
    page.evaluate("popout.window && popout.close()")
    floating = open_floating(context, page)
    ok("it opens again after closing", floating.inner_text(".popout-speech").startswith("A line"))
    page.click("#popout-button")
    ok("the toolbar button closes it", page.evaluate("!popout.window"))


def check(page, part):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # by double-click, the browser refuses to read data/script.json; the app expects that
    page.on("console", lambda message: message.type == "error"
            and not any(known in message.text for known in ("data/script.json", "net::ERR_FAILED"))
            and errors.append(message.text))
    try:
        part()
    except Exception:
        ok("no crash", False)
        traceback.print_exc()
    ok("no errors in the console" + (": " + "; ".join(errors[:3]) if errors else ""), not errors)


def with_real_tabs(playwright, channel, profile, url):
    """The floating window tests need a tab that really becomes hidden. A browser that Playwright
    launches always reports its tabs as focused, so start it ourselves and only attach."""
    exe = os.environ.get("BROWSER") or next(found for name in BROWSERS[channel] if (found := shutil.which(name)))
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
    process = subprocess.Popen([exe, f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                                "--no-first-run", "--no-default-browser-check", *FAKE_MEDIA, "about:blank"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for attempt in range(50):
            try:
                tab = Tab(playwright, port)
                break
            except Exception:
                if attempt == 49:
                    raise
                threading.Event().wait(.2)
        check(tab.page, lambda: floating_window(tab, url))
        tab.browser.close()
    finally:
        process.kill()
        process.wait()


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    urls = {"file": (ROOT / "index.html").as_uri(), "http": f"http://127.0.0.1:{server.server_port}/index.html"}
    with sync_playwright() as playwright, tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        for channel in CHANNELS:
            for scheme, url in urls.items():
                print(f"--- {channel}, {scheme}", flush=True)
                context = playwright.chromium.launch_persistent_context(
                    f"{temp}/{channel}-{scheme}", channel=channel, headless=False, accept_downloads=True,
                    viewport={"width": 1200, "height": 800}, args=FAKE_MEDIA)
                page = context.pages[0]
                check(page, lambda: core(page, url))
                context.close()
                with_real_tabs(playwright, channel, f"{temp}/{channel}-{scheme}-floating", url)
    server.shutdown()
    print(f"{sum(results)} of {len(results)} passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
