const $ = id => document.getElementById(id);
const speech = $("speech"), playButton = $("play-button"), speed = $("speed"), widthInput = $("width");
let fontSize = innerWidth <= 700 ? 30 : 48;
let columnWidth = 22;
let position = 0;      // top of the text, in pixels from the top of the screen
let playing = false;
let held = false;      // paused only because the mouse is over Pause
let ready = false;     // a script is loaded
let frame, lastTime, idleTimer, countTimer, toastTimer, wakeLock;
let undo = null, toastKey, toastValues;
let place = 0;         // how far through the speech, 0 to 1
let wordCount = 0;

const target = $("target");
const FRAMES = ["off", "9:16", "1:1", "16:9"];
let frameShape = "off";
const SAMPLE = [
    "Hi, and welcome. This is a sample script, so you can see how the teleprompter moves.",
    "Keep your eyes on the line between the two arrows. It sits close to your camera.",
    "Too fast or too slow? Change the speed with the up and down arrow keys.",
    "When you are ready, paste your own words and press Record."
].join("\n\n");

// swaps the icon and the name of a toolbar button
function setButton(button, icon, label) {
    button.querySelector("use").setAttribute("href", "#i-" + icon);
    setText(button.querySelector(".tip"), label);
}

// Ticker: the script is one line across the top and moves sideways, towards where it is read from.
// position is then measured from the left edge (from the right edge for right-to-left scripts).
const isTicker = () => document.body.classList.contains("ticker");
const isRtl = () => getComputedStyle(speech).direction === "rtl";
// One line is far longer than the wrapped text is tall: a 22em line stands for 1.6em of scrolling,
// so the same speed setting reads at about the same pace in both layouts.
const pace = () => speed.value * (isTicker() ? 10 : 1);

// startPos: the first line sits on the reading arrows. endPos: the last line has reached them.
// done: how far the text has travelled between the two, 0 at the start and 1 at the end.
const startPos = () => isTicker() ? innerWidth * 0.4 : innerHeight * 0.35;
const endPos = () => startPos() - Math.max(0, isTicker() ? speech.offsetWidth - fontSize * 4 : speech.offsetHeight - fontSize * 1.6);
const done = () => (startPos() - position) / (startPos() - endPos() || 1);

// pace() is in pixels per second, so distance / pace() is the reading time in seconds
function wordsPerMinute(distance = startPos() - endPos()) {
    if (!ready) return null;
    if (distance <= 0 || !wordCount) return null;
    return Math.round(wordCount * pace() * 60 / distance);
}

// the buttons render() greys out, looked up once because it runs on every animation frame
const actionButtons = Object.fromEntries(["restart", "back", "next", "slower", "faster", "smaller", "bigger", "mirror"]
    .map(name => [name, document.querySelector(`[data-action="${name}"]`)]));

// writing the same text again still replaces the DOM node, so skip it
function write(element, text) {
    if (element.textContent !== text) element.textContent = text;
}

function render() {
    // measured once, before any style below is changed
    const start = startPos(), end = endPos(), distance = start - end;
    place = Math.min(1, Math.max(0, done()));
    speech.style.transform = !isTicker() ? `translateY(${position}px)` : `translateX(${isRtl() ? -position : position}px)`;
    $("progress").style.transform = `scaleX(${place})`;
    // here, so Restart and Back also change "Again" back to "Play"
    if (!playing && !held && !countTimer) {
        const over = ready && position <= end && position < start;
        setButton(playButton, over ? "restart" : "play", over ? "Again" : "Play");
    }
    const left = Math.max(0, Math.ceil((position - end) / pace()));
    write($("time-left"), ready ? t("{time} left", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` }) : "");
    const wpm = wordsPerMinute(distance);
    write($("wpm"), wpm === null ? "" : t("{wpm} WPM", { wpm }));
    $("speed-value").value = speed.value;
    $("font-value").value = fontSize;
    widthInput.value = columnWidth;
    $("width-value").value = columnWidth;

    $("welcome").hidden = ready;
    // an estimate: the time the scroll takes at this speed, against the chosen video length
    const over = Math.round(distance / pace()) - target.value;
    write($("fit"), !ready || target.value === "0" ? ""
        : over > 0 ? t("{over} s over {target} s", { over, target: target.value })
        : over < 0 ? t("{over} s under {target} s", { over: -over, target: target.value })
        : t("fits {target} s", { target: target.value }));

    // grey out what cannot be used right now
    const off = {
        restart: !ready, back: !ready, next: !ready,
        slower: speed.value === speed.min, faster: speed.value === speed.max,
        smaller: fontSize <= 20, bigger: fontSize >= 100
    };
    for (const name in off) actionButtons[name].disabled = off[name];
    playButton.disabled = !ready;
    $("ticker-button").setAttribute("aria-pressed", isTicker());
    actionButtons.mirror.setAttribute("aria-pressed", document.body.classList.contains("mirror"));
    if (typeof popout !== "undefined") popout.update(); // popout.js loads after the first render
}

// While the floating window is open its frames drive the scroll: this tab's stop when it is hidden.
const frameHost = () => (typeof popout !== "undefined" && popout.window) || window;

function animate() {
    // one clock for both windows: each window's frame timestamps start from its own zero
    const now = performance.now();
    // time-based, so the speed is the same on 60 Hz and 120 Hz screens
    position -= pace() * Math.min(now - lastTime, 100) / 1000;
    lastTime = now;
    const end = endPos();
    if (position <= end) {
        position = end;
        return pause(); // renders, and no further frame is requested
    }
    render();
    if (playing) frame = frameHost().requestAnimationFrame(animate);
}

// From the top you get 3, 2, 1 to look at the camera. In the middle it starts at once.
function start() {
    if (!ready || playing || countTimer) return;
    if (position <= endPos()) position = startPos();
    render();
    if (position < startPos()) return run();

    let left = 3;
    setButton(playButton, "cancel", "Cancel");
    const showCount = () => {
        $("countdown").textContent = left;
        if (typeof popout !== "undefined") popout.update();
    };
    countTimer = setInterval(() => {
        if (--left) showCount();
        else run();
    }, 1000);
    showCount(); // after the timer exists, so the floating button already says Cancel
}

function stopCount() {
    clearInterval(countTimer);
    countTimer = 0;
    $("countdown").textContent = "";
}

function run() {
    stopCount();
    playing = true;
    held = false;
    setButton(playButton, "pause", "Pause");
    lastTime = performance.now();
    frame = frameHost().requestAnimationFrame(animate);
    keepAwake();
    wake();
    dispatchEvent(new Event("scrollstart"));
}

// Stop the screen from going dark while the text moves. A hidden tab loses its lock and cannot
// take a new one, so ask through the floating window when that is what is being read.
function keepAwake() {
    frameHost().navigator.wakeLock?.request("screen")
        .then(lock => {
            if (!playing) return lock.release();
            wakeLock?.release().catch(() => {});
            wakeLock = lock;
        })
        .catch(() => {});
}

function pause() {
    playing = false;
    held = false;
    frameHost().cancelAnimationFrame(frame);
    stopCount();
    wakeLock?.release().catch(() => {});
    wakeLock = null;
    render();
    wake();
    dispatchEvent(new Event("scrollstop"));
}

function toggle() {
    playing || held || countTimer ? pause() : start();
}

// Show the controls, then hide them again while the text is moving.
function wake() {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    if (playing) idleTimer = setTimeout(() => document.body.classList.add("idle"), 2500);
}

function restart() {
    pause();
    position = startPos();
    render();
}

// negative pixels move the text up (forward), positive move it down (back); stops at both ends
function moveBy(pixels) {
    position = Math.max(endPos(), Math.min(startPos(), position + pixels));
    render();
}

// one jump of a few lines: -1 is forward (Page Down), 1 is back (Page Up)
function moveText(direction) {
    moveBy(direction * fontSize * (isTicker() ? 12 : 3.2));
}

function changeSpeed(direction) {
    direction > 0 ? speed.stepUp() : speed.stepDown();
    render();
    savePrefs();
    wake();
}

// puts the current text size on the page
function applyFont() {
    speech.style.fontSize = fontSize + "px";
    // the arrows follow the middle of the line being read
    document.documentElement.style.setProperty("--reading-size", fontSize + "px");
}

// setFont and setWidth keep your place in the speech while the layout changes
function setFont(size) {
    const at = place;
    fontSize = Math.max(20, Math.min(100, size));
    applyFont();
    position = startPos() - at * (startPos() - endPos());
    render();
}

function setWidth(width) {
    const at = place;
    columnWidth = Math.max(10, Math.min(40, width));
    speech.style.maxWidth = columnWidth + "em";
    position = startPos() - at * (startPos() - endPos());
    render();
}

function changeFont(direction) {
    setFont(fontSize + direction * 4);
    savePrefs();
}

// keeps your place in the speech, like setFont
function setTicker(on) {
    const at = place;
    document.body.classList.toggle("ticker", on);
    position = startPos() - at * (startPos() - endPos());
    render();
}

function toggleTicker() {
    setTicker(!isTicker());
    savePrefs();
}

function toggleMirror() {
    document.body.classList.toggle("mirror");
    render();
    savePrefs();
}

// an on-screen guide for the crop you will make later; it does not change the recording
function setFrame(shape) {
    frameShape = shape;
    const guide = $("frame"), button = document.querySelector('[data-action="frame"]');
    guide.hidden = shape === "off";
    if (!guide.hidden) {
        const [w, h] = shape.split(":");
        guide.style.setProperty("--ratio", w / h);
        guide.dataset.label = shape;
    }
    button.classList.toggle("on", !guide.hidden);
    button.querySelector(".tip").textContent = t("Framing guide: {shape}", { shape: t(shape) });
}

function nextFrame() {
    setFrame(FRAMES[(FRAMES.indexOf(frameShape) + 1) % FRAMES.length]);
    savePrefs();
}

function savePrefs() {
    try {
        localStorage.setItem("teleprompter-prefs", JSON.stringify({
            speed: +speed.value,
            fontSize,
            columnWidth,
            frameShape,
            target: target.value,
            mirror: document.body.classList.contains("mirror"),
            ticker: isTicker()
        }));
    } catch {} // storage blocked: settings just last until the page closes
}

function loadPrefs() {
    try {
        const prefs = JSON.parse(localStorage.getItem("teleprompter-prefs")) || {};
        if (Number.isFinite(prefs.speed)) speed.value = prefs.speed;
        if (Number.isFinite(prefs.fontSize)) setFont(prefs.fontSize);
        if (Number.isFinite(prefs.columnWidth)) setWidth(prefs.columnWidth);
        if (FRAMES.includes(prefs.frameShape)) setFrame(prefs.frameShape);
        if ([...target.options].some(o => o.value === prefs.target)) target.value = prefs.target;
        if (typeof prefs.mirror === "boolean") {
            document.body.classList.toggle("mirror", prefs.mirror);
        }
        if (typeof prefs.ticker === "boolean") setTicker(prefs.ticker);
    } catch {}
    render();
}

function renderToast() {
    if (toastKey) {
        const values = { ...toastValues };
        if (values.reason) values.reason = t(values.reason);
        $("toast-text").textContent = t(toastKey, values);
    }
}

function toast(key, undoAction = null, values = {}) {
    undo = undoAction;
    toastKey = key;
    toastValues = values;
    renderToast();
    $("undo-button").hidden = !undo;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").hidden = true, 8000);
}

addEventListener("languagechange", () => {
    setFrame(frameShape);
    render();
    renderToast();
});

function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
}

// Hovering Pause holds the text; moving away resumes. A click keeps it paused.
playButton.addEventListener("pointerenter", e => {
    if (e.pointerType !== "mouse" || !playing) return;
    pause();
    held = true;
    setButton(playButton, "pause", "Paused");
});
playButton.addEventListener("pointerleave", () => { if (held) run(); });
playButton.addEventListener("click", toggle);

target.addEventListener("change", () => { render(); savePrefs(); });
speed.addEventListener("input", () => { render(); savePrefs(); });
widthInput.addEventListener("input", () => { setWidth(+widthInput.value); savePrefs(); });
addEventListener("resize", () => setFont(fontSize));
addEventListener("pointermove", wake);
addEventListener("pointerdown", wake);
// a mouse click must not leave focus behind: it would keep the controls on screen
addEventListener("click", e => { if (e.detail) e.target.closest(".dock button")?.blur(); }, true);

// drag the text with a finger or the mouse; a plain click plays or pauses
let dragAt = null, dragged = false;
const pointerAt = e => !isTicker() ? e.clientY : (isRtl() !== document.body.classList.contains("mirror") ? -e.clientX : e.clientX);
$("stage").addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    dragAt = pointerAt(e);
    dragged = false;
    $("stage").setPointerCapture(e.pointerId);
});
$("stage").addEventListener("pointermove", e => {
    if (dragAt === null || !ready || (!dragged && Math.abs(pointerAt(e) - dragAt) < 8)) return;
    dragged = true;
    moveBy(pointerAt(e) - dragAt);
    dragAt = pointerAt(e);
});
$("stage").addEventListener("pointerup", () => dragAt = null);
$("stage").addEventListener("pointercancel", () => dragAt = null);
$("stage").addEventListener("click", () => {
    if (!ready) openEditor();
    else if (!dragged) toggle();
});

const dialogOpen = () => document.querySelector("dialog[open]");
addEventListener("wheel", e => {
    if (e.ctrlKey || dialogOpen() || !ready) return; // Ctrl+wheel and pinch are zooming
    moveBy(-e.deltaY);
    wake();
}, { passive: true });
// a hidden tab pauses, unless the floating window is there to be read from
document.addEventListener("visibilitychange", () => { if (document.hidden && frameHost() === window) pause(); });

const keyActions = {
    Space: toggle,
    ArrowUp: () => changeSpeed(1),
    ArrowDown: () => changeSpeed(-1),
    Equal: () => changeFont(1),
    NumpadAdd: () => changeFont(1),
    Minus: () => changeFont(-1),
    NumpadSubtract: () => changeFont(-1),
    PageUp: () => moveText(1),
    PageDown: () => moveText(-1),
    KeyR: restart,
    KeyF: fullscreen,
    KeyM: toggleMirror,
    KeyG: nextFrame,
    KeyT: toggleTicker
};

// also used by the floating window
function handleKey(e) {
    // a dialog blocks its own page's keys, not those typed in the floating window
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target.ownerDocument === document && dialogOpen()) || e.target.matches("select")) return;
    // Up and Down on a focused slider move that slider
    if ((e.code === "ArrowUp" || e.code === "ArrowDown") && e.target.matches('input[type="range"]')) return;
    // a button reached with Tab keeps its normal Space / Enter behaviour
    if (e.code === "Space" && e.target.matches("button:focus-visible")) return;

    if (keyActions[e.code]) {
        e.preventDefault();
        if (e.repeat && ["Space", "KeyR", "KeyF", "KeyM", "KeyG", "KeyT"].includes(e.code)) return;
        keyActions[e.code]();
    }
}
addEventListener("keydown", handleKey);

// Script and settings come from a JSON file. Throws if the file is not usable.
function applyConfig(json) {
    const config = JSON.parse(json);
    const lines = [].concat(config?.script);
    if (!lines.every(line => typeof line === "string") || !lines.join("").trim()) {
        throw new Error("the script is empty, or it is not written as text in quotes");
    }
    ready = true;
    draft = null; // it belonged to the script being replaced
    speech.textContent = lines.join("\n\n");
    wordCount = speech.textContent.split(/\s+/).filter(Boolean).length; // once, not on every frame
    if (Number.isFinite(config.speed)) speed.value = config.speed;
    if (Number.isFinite(config.fontSize) && innerWidth > 700) setFont(config.fontSize);
    restart();
}

// Use a script and remember it for next time.
function use(json) {
    let previous = null, saved = true;
    try { previous = localStorage.getItem("teleprompter"); } catch {}
    applyConfig(json);
    try { localStorage.setItem("teleprompter", json); } catch { saved = false; }
    savePrefs();
    toast(saved ? "Script loaded" : "Script loaded, but this browser could not save it",
        previous && previous !== json ? () => use(previous) : null);
}

// Plain text (pasted or from a .txt file) goes through the same path as JSON.
function useText(text) {
    const clean = text.replace(/\r\n?/g, "\n").replace(/\n\s*\n/g, "\n\n").trim();
    use(JSON.stringify({ script: clean }));
}

// Remove Markdown symbols so they are not read aloud.
function stripMarkdown(md) {
    return md.replace(/\r\n?/g, "\n")
        .replace(/^\uFEFF?---\n[\s\S]*?\n---\n/, "")            // front matter
        .replace(/<!--[\s\S]*?-->/g, "")                       // HTML comments
        .replace(/^ *(`{3,}|~{3,}).*$/gm, "")                  // code fences
        .replace(/^ *([-*_=])( *\1){2,} *$/gm, "")              // divider lines and heading underlines
        .replace(/^ *(#{1,6} +|> ?|[-*+] +(\[[ xX]\] +)?)/gm, "") // headings, quotes, bullets, tasks
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")              // links, images
        .replace(/(\*\*|__|~~)(.+?)\1/g, "$2")                  // bold, strikethrough
        .replace(/(?<!\w)([*_])(?!\s)([^\n]+?)\1(?!\w)/g, "$2") // italic
        .replace(/`/g, "");
}

let draft = null; // typed text from an editor closed with Escape, shown again next time

function openEditor() {
    pause();
    $("editor-text").value = draft ?? (ready ? speech.textContent : "");
    $("editor").returnValue = "";
    $("editor").showModal();
}

$("editor").addEventListener("close", function () {
    // Use and Cancel are decisions; Escape returns nothing and must not throw the typing away
    const typed = $("editor-text").value;
    draft = this.returnValue === "" && typed !== (ready ? speech.textContent : "") ? typed : null;
    if (this.returnValue !== "use") return;
    try {
        useText($("editor-text").value);
    } catch (error) {
        toast("Could not use that script: {reason}", null, { reason: error.message });
    }
});

async function openFile(file) {
    if (!file) return;
    try {
        if (!/\.(txt|md|markdown|json)$/i.test(file.name)) throw new Error("use a .txt, .md or .json file");
        const content = await file.text();
        if (/\.json$/i.test(file.name)) use(content);
        else useText(/\.(md|markdown)$/i.test(file.name) ? stripMarkdown(content) : content);
    } catch (error) {
        toast("Could not open {name}: {reason}", null, { name: file.name, reason: error.message });
    }
}

$("file-input").addEventListener("change", function () {
    openFile(this.files[0]);
    this.value = ""; // so the same file can be opened again after editing
});
// without preventDefault, a dropped file would replace the whole page
const isFileDrag = e => e.dataTransfer.types.includes("Files");
addEventListener("dragover", e => { if (isFileDrag(e)) e.preventDefault(); });
addEventListener("drop", e => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    openFile(e.dataTransfer.files[0]);
});
$("undo-button").addEventListener("click", () => {
    const action = undo;
    $("toast").hidden = true;
    action?.();
});

// Your last pasted or opened script comes first, then data/script.json (needs a web server).
async function load() {
    try {
        applyConfig(localStorage.getItem("teleprompter"));
    } catch {
        try {
            const response = await fetch("data/script.json", { cache: "no-store" });
            if (!response.ok) throw new Error("not found");
            applyConfig(await response.text());
        } catch {
            speech.textContent = ""; // the welcome panel says what to do
            restart();
        }
    }
    loadPrefs();
}

const buttonActions = {
    restart,
    back: () => moveText(1),
    next: () => moveText(-1),
    slower: () => changeSpeed(-1),
    faster: () => changeSpeed(1),
    smaller: () => changeFont(-1),
    bigger: () => changeFont(1),
    paste: openEditor,
    sample: () => useText(SAMPLE),
    frame: nextFrame,
    open: () => $("file-input").click(),
    mirror: toggleMirror,
    ticker: toggleTicker,
    fullscreen,
    help: () => { pause(); $("help").showModal(); }
};
document.querySelector('[data-action="fullscreen"]').hidden = !document.fullscreenEnabled;
document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => buttonActions[button.dataset.action]());
});

applyFont();
load();
document.fonts.ready.then(render);
