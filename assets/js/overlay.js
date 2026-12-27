// Subtitles and a logo, drawn into the recorded video. Uses teleprompter.js and recorder.js.
const logoImage = $("logo"), logoButton = $("logo-button"), logoInput = $("logo-input"),
    subtitleButton = $("subtitle-button");
let subtitles = false;
let logoPlace = { x: 1, y: .2 };   // 0 is the left or top edge of the picture, 1 the right or bottom
let composer = null;               // the canvas being recorded, while there is something to draw on it
let lineCache = { lines: [] };

try {
    subtitles = localStorage.getItem("teleprompter-subtitles") === "on";
    const saved = JSON.parse(localStorage.getItem("teleprompter-logo"));
    if (saved?.src?.startsWith("data:image/")) {
        if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) logoPlace = { x: saved.x, y: saved.y };
        logoImage.src = saved.src;
    }
} catch {} // storage blocked or damaged: start without them

// The words of each line as they are wrapped on screen. Called for every recorded frame,
// so the lines are measured again only when the text, its size or its width changes.
function speechLines() {
    const node = speech.firstChild, text = node?.data || "", width = speech.offsetWidth;
    if (text === lineCache.text && fontSize === lineCache.fontSize && width === lineCache.width) return lineCache.lines;
    const lines = [], range = document.createRange(), speechTop = speech.getBoundingClientRect().top;
    for (const word of text.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const top = range.getBoundingClientRect().top - speechTop;
        const last = lines[lines.length - 1];
        if (last && Math.abs(top - last.top) < fontSize / 2) last.text += " " + word[0];
        else lines.push({ top, text: word[0] });
    }
    lineCache = { text, fontSize, width, lines };
    return lines;
}

// the line at the reading arrows: the one being read aloud
function currentLine() {
    const lines = speechLines();
    const travelled = startPos() - position + fontSize * .8;
    return lines.findLast(line => line.top - lines[0].top <= travelled)?.text || "";
}

// where the picture sits on screen (it is fitted inside the window)
function pictureBox() {
    const ratio = preview.videoWidth / preview.videoHeight || 16 / 9;
    const width = Math.min(innerWidth, innerHeight * ratio), height = width / ratio;
    return { left: (innerWidth - width) / 2, top: (innerHeight - height) / 2, width, height };
}

// the logo's rectangle inside a picture of this size, with a small margin
function logoRect(width, height) {
    const shape = logoImage.naturalHeight / logoImage.naturalWidth || 1;
    const w = Math.min(width * .16, height * .2 / shape), h = w * shape, margin = width * .025;
    return { x: margin + logoPlace.x * (width - w - 2 * margin), y: margin + logoPlace.y * (height - h - 2 * margin), w, h };
}

function placeLogo() {
    logoImage.hidden = !logoImage.getAttribute("src") || !filming();
    if (logoImage.hidden) return;
    const box = pictureBox(), rect = logoRect(box.width, box.height);
    Object.assign(logoImage.style, { left: box.left + rect.x + "px", top: box.top + rect.y + "px", width: rect.w + "px", height: rect.h + "px" });
}

function moveLogo(x, y) {
    const snap = v => Math.abs(v - .5) < .03 ? .5 : v < .04 ? 0 : v > .96 ? 1 : v; // settles on edges and centre
    logoPlace = { x: snap(Math.min(1, Math.max(0, x))), y: snap(Math.min(1, Math.max(0, y))) };
    placeLogo();
}

function saveLogo() {
    try {
        const src = logoImage.getAttribute("src");
        if (src) localStorage.setItem("teleprompter-logo", JSON.stringify({ src, ...logoPlace }));
        else localStorage.removeItem("teleprompter-logo");
    } catch {
        toast("This logo is too big to remember. It stays until you close the page");
    }
}

function removeLogo() {
    logoImage.removeAttribute("src");
    showOverlayTools();
    saveLogo();
}

// the two buttons only make sense with a picture
function showOverlayTools() {
    logoButton.hidden = subtitleButton.hidden = !filming();
    const hasLogo = !!logoImage.getAttribute("src");
    setButton(logoButton, hasLogo ? "no-logo" : "logo", hasLogo ? "Remove logo" : "Add logo");
    subtitleButton.setAttribute("aria-pressed", subtitles);
    placeLogo();
}

function drawSubtitle(context, width, height) {
    const text = currentLine();
    if (!text) return;
    const size = Math.round(Math.min(width, height) * .05);
    context.font = `700 ${size}px "Atkinson Hyperlegible", Verdana, sans-serif`;
    // stay inside the framing guide, so a later crop does not cut the words
    const [w, h] = frameShape === "off" ? [width, height] : frameShape.split(":").map(Number);
    const widest = Math.min(width, height * w / h) * .9;
    const rows = [""];
    for (const word of text.split(" ")) {
        const longer = (rows[rows.length - 1] + " " + word).trim();
        if (context.measureText(longer).width > widest && rows[rows.length - 1]) rows.push(word);
        else rows[rows.length - 1] = longer;
    }
    context.textAlign = "center";
    context.textBaseline = "middle";
    rows.forEach((row, i) => {
        const y = height * .9 - (rows.length - 1 - i) * size * 1.4;
        const wide = context.measureText(row).width + size;
        context.fillStyle = "rgb(0 0 0 / .65)";
        context.fillRect((width - wide) / 2, y - size * .7, wide, size * 1.4);
        context.fillStyle = "#fff";
        context.fillText(row, width / 2, y, widest);
    });
}

// What to record: the camera as it is, or a canvas with the extras drawn over it.
function composeStream(source) {
    if (!filming() || (!subtitles && logoImage.hidden)) return source;
    const canvas = Object.assign(document.createElement("canvas"), { width: preview.videoWidth || 1280, height: preview.videoHeight || 720 });
    const context = canvas.getContext("2d");
    const draw = () => {
        context.drawImage(preview, 0, 0, canvas.width, canvas.height);
        if (logoImage.getAttribute("src") && logoImage.complete) {
            const r = logoRect(canvas.width, canvas.height);
            context.drawImage(logoImage, r.x, r.y, r.w, r.h);
        }
        if (subtitles) drawSubtitle(context, canvas.width, canvas.height);
    };
    draw();
    // shortcut: a timer slows down in a hidden tab; move to a worker if people record while switching tabs
    const timer = setInterval(draw, 1000 / 30);
    const video = canvas.captureStream(30);
    composer = { canvas, timer, video };
    subtitleButton.disabled = logoButton.disabled = true; // decided for the whole take
    return new MediaStream([...video.getVideoTracks(), ...source.getAudioTracks()]);
}

function stopCompose() {
    if (!composer) return;
    clearInterval(composer.timer);
    composer.video.getTracks().forEach(track => track.stop());
    composer = null;
    subtitleButton.disabled = logoButton.disabled = false;
}

subtitleButton.addEventListener("click", () => {
    subtitles = !subtitles;
    try { localStorage.setItem("teleprompter-subtitles", subtitles ? "on" : "off"); } catch {}
    showOverlayTools();
    toast(subtitles ? "Subtitles will be added to your video" : "Subtitles off");
});
logoButton.addEventListener("click", () => logoImage.getAttribute("src") ? removeLogo() : logoInput.click());
logoInput.addEventListener("change", () => {
    const file = logoInput.files[0];
    logoInput.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Choose an image file for the logo");
    const reader = new FileReader();
    reader.onload = () => logoImage.src = reader.result;
    reader.onerror = () => toast("Could not read that image");
    reader.readAsDataURL(file);
});
logoImage.addEventListener("load", () => {
    showOverlayTools();
    saveLogo();
    if (filming()) toast("Drag the logo to where you want it");
});
logoImage.addEventListener("error", () => { removeLogo(); toast("Could not use that image"); });

let grab = null; // where inside the logo the pointer took hold
logoImage.addEventListener("pointerdown", e => {
    e.preventDefault();
    logoImage.focus();
    const rect = logoImage.getBoundingClientRect();
    grab = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    logoImage.setPointerCapture(e.pointerId);
});
logoImage.addEventListener("pointermove", e => {
    if (!grab) return;
    const box = pictureBox(), r = logoRect(box.width, box.height), margin = box.width * .025;
    moveLogo((e.clientX - grab.x - box.left - margin) / (box.width - r.w - 2 * margin || 1),
        (e.clientY - grab.y - box.top - margin) / (box.height - r.h - 2 * margin || 1));
});
for (const type of ["pointerup", "pointercancel"]) {
    logoImage.addEventListener(type, () => { if (grab) saveLogo(); grab = null; });
}
logoImage.addEventListener("keydown", e => {
    const step = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.code];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation(); // the arrows move the logo here, not the scroll speed
    moveLogo(logoPlace.x + step[0], logoPlace.y + step[1]);
    saveLogo();
});
addEventListener("resize", placeLogo);
preview.addEventListener("resize", placeLogo);
