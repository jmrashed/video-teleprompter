// Subtitles, a logo and the camera circle, drawn into the recorded video. Uses teleprompter.js and recorder.js.
class Overlay {
    logoImage = $("logo");
    logoButton = $("logo-button");
    logoInput = $("logo-input");
    subtitleButton = $("subtitle-button");
    subtitles = false;
    logoPlace = { x: 1, y: .2 };   // 0 is the left or top edge of the picture, 1 the right or bottom
    composer = null;               // the canvas being recorded, while there is something to draw on it
    lineCache = { lines: [] };
    grab = null;                   // where inside the logo the pointer took hold

    constructor() {
        this.restore();
        this.bindEvents();
    }

    restore() {
        try {
            this.subtitles = localStorage.getItem("teleprompter-subtitles") === "on";
            const saved = JSON.parse(localStorage.getItem("teleprompter-logo"));
            if (saved?.src?.startsWith("data:image/")) {
                if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) this.logoPlace = { x: saved.x, y: saved.y };
                this.logoImage.src = saved.src;
            }
        } catch {} // storage blocked or damaged: start without them
    }

    // The words of each line as they are wrapped on screen. Called for every recorded frame,
    // so the lines are measured again only when the text, its size or its width changes.
    speechLines() {
        const node = speech.firstChild, text = node?.data || "", width = speech.offsetWidth, cache = this.lineCache;
        if (text === cache.text && fontSize === cache.fontSize && width === cache.width) return cache.lines;
        const lines = [], range = document.createRange(), box = speech.getBoundingClientRect();
        const sideways = isTicker(), rtl = sideways && isRtl();
        for (const word of text.matchAll(/\S+/g)) {
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            const rect = range.getBoundingClientRect();
            // how far along the scroll the word sits: down the text, or along the single line
            const at = !sideways ? rect.top - box.top : rtl ? box.right - rect.right : rect.left - box.left;
            const last = lines[lines.length - 1];
            const fits = last && (sideways ? at - last.at < columnWidth * fontSize : Math.abs(at - last.at) < fontSize / 2);
            if (fits) last.text += " " + word[0];
            else lines.push({ at, text: word[0] });
        }
        this.lineCache = { text, fontSize, width, lines };
        return lines;
    }

    // the line at the reading arrows: the one being read aloud
    currentLine() {
        const lines = this.speechLines();
        const travelled = startPos() - position + fontSize * .8;
        return lines.findLast(line => line.at - lines[0].at <= travelled)?.text || "";
    }

    // where the picture sits on screen (it is fitted inside the window)
    pictureBox() {
        const ratio = preview.videoWidth / preview.videoHeight || 16 / 9;
        const width = Math.min(innerWidth, innerHeight * ratio), height = width / ratio;
        return { left: (innerWidth - width) / 2, top: (innerHeight - height) / 2, width, height };
    }

    // the logo's rectangle inside a picture of this size, with a small margin
    logoRect(width, height) {
        const shape = this.logoImage.naturalHeight / this.logoImage.naturalWidth || 1;
        const w = Math.min(width * .16, height * .2 / shape), h = w * shape, margin = width * .025;
        const { x, y } = this.logoPlace;
        return { x: margin + x * (width - w - 2 * margin), y: margin + y * (height - h - 2 * margin), w, h };
    }

    placeLogo() {
        const image = this.logoImage;
        image.hidden = !image.getAttribute("src") || !filming() || sharing();
        if (image.hidden) return;
        const box = this.pictureBox(), rect = this.logoRect(box.width, box.height);
        Object.assign(image.style, { left: box.left + rect.x + "px", top: box.top + rect.y + "px", width: rect.w + "px", height: rect.h + "px" });
    }

    moveLogo(x, y) {
        const snap = v => Math.abs(v - .5) < .03 ? .5 : v < .04 ? 0 : v > .96 ? 1 : v; // settles on edges and centre
        this.logoPlace = { x: snap(Math.min(1, Math.max(0, x))), y: snap(Math.min(1, Math.max(0, y))) };
        this.placeLogo();
    }

    saveLogo() {
        try {
            const src = this.logoImage.getAttribute("src");
            if (src) localStorage.setItem("teleprompter-logo", JSON.stringify({ src, ...this.logoPlace }));
            else localStorage.removeItem("teleprompter-logo");
        } catch {
            toast("This logo is too big to remember. It stays until you close the page");
        }
    }

    removeLogo() {
        this.logoImage.removeAttribute("src");
        this.showTools();
        this.saveLogo();
    }

    // the camera circle's square, in the bottom left corner of a picture of this size
    bubbleRect(width, height) {
        const size = Math.min(width, height) * .25, margin = width * .025;
        return { x: margin, y: height - size - margin, size };
    }

    placeBubble() {
        bubble.hidden = !bubble.srcObject || !sharing();
        if (bubble.hidden) return;
        const box = this.pictureBox(), rect = this.bubbleRect(box.width, box.height);
        Object.assign(bubble.style, { left: box.left + rect.x + "px", top: box.top + rect.y + "px", width: rect.size + "px", height: rect.size + "px" });
    }

    drawBubble(context, width, height) {
        const { videoWidth, videoHeight } = bubble;
        if (!videoWidth) return;
        const { x, y, size } = this.bubbleRect(width, height), side = Math.min(videoWidth, videoHeight);
        context.save();
        context.beginPath();
        context.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
        context.clip();
        context.drawImage(bubble, (videoWidth - side) / 2, (videoHeight - side) / 2, side, side, x, y, size, size);
        context.restore();
    }

    // the two buttons only make sense with a picture
    showTools() {
        this.logoButton.hidden = this.subtitleButton.hidden = !filming() || sharing();
        const hasLogo = !!this.logoImage.getAttribute("src");
        setButton(this.logoButton, hasLogo ? "no-logo" : "logo", hasLogo ? "Remove logo" : "Add logo");
        this.subtitleButton.setAttribute("aria-pressed", this.subtitles);
        this.placeLogo();
        this.placeBubble();
    }

    drawSubtitle(context, width, height) {
        const text = this.currentLine();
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

    drawFrame(context, { width, height }) {
        // the camera can change shape mid-take (a turned phone): keep its proportions, with black bars
        const sourceWidth = preview.videoWidth || width, sourceHeight = preview.videoHeight || height;
        const scale = Math.min(width / sourceWidth, height / sourceHeight);
        const w = sourceWidth * scale, h = sourceHeight * scale;
        context.fillStyle = "#000";
        context.fillRect(0, 0, width, height);
        context.drawImage(preview, (width - w) / 2, (height - h) / 2, w, h);
        if (sharing()) return this.drawBubble(context, width, height); // no logo or subtitles over a screen
        if (this.logoImage.getAttribute("src") && this.logoImage.complete) {
            const r = this.logoRect(width, height);
            context.drawImage(this.logoImage, r.x, r.y, r.w, r.h);
        }
        if (this.subtitles) this.drawSubtitle(context, width, height);
    }

    // Calls draw 30 times a second. A worker keeps the time, because a page's own timers
    // slow to a crawl while its tab is hidden, which it is while you present a shared tab.
    tick(draw) {
        try {
            const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 1000 / 30)"], { type: "text/javascript" }));
            const worker = new Worker(url);
            URL.revokeObjectURL(url);
            worker.onmessage = draw;
            return () => worker.terminate();
        } catch {
            const timer = setInterval(draw, 1000 / 30);
            return () => clearInterval(timer);
        }
    }

    // What to record: the picture as it is, or a canvas with the extras drawn over it.
    composeStream(source) {
        const extras = sharing() ? !!bubble.srcObject : this.subtitles || !this.logoImage.hidden;
        if (!filming() || !extras) return source;
        const canvas = Object.assign(document.createElement("canvas"), { width: preview.videoWidth || 1280, height: preview.videoHeight || 720 });
        const context = canvas.getContext("2d");
        const draw = () => this.drawFrame(context, canvas);
        draw();
        const stopTicking = this.tick(draw);
        const video = canvas.captureStream(30);
        this.composer = { canvas, stopTicking, video };
        this.subtitleButton.disabled = this.logoButton.disabled = true; // decided for the whole take
        return new MediaStream([...video.getVideoTracks(), ...source.getAudioTracks()]);
    }

    stopCompose() {
        if (!this.composer) return;
        this.composer.stopTicking();
        this.composer.video.getTracks().forEach(track => track.stop());
        this.composer = null;
        this.subtitleButton.disabled = this.logoButton.disabled = false;
    }

    toggleSubtitles() {
        this.subtitles = !this.subtitles;
        try { localStorage.setItem("teleprompter-subtitles", this.subtitles ? "on" : "off"); } catch {}
        this.showTools();
        toast(this.subtitles ? "Subtitles will be added to your video" : "Subtitles off");
    }

    readLogoFile() {
        const file = this.logoInput.files[0];
        this.logoInput.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) return toast("Choose an image file for the logo");
        const reader = new FileReader();
        reader.onload = () => this.logoImage.src = reader.result;
        reader.onerror = () => toast("Could not read that image");
        reader.readAsDataURL(file);
    }

    startDrag(e) {
        e.preventDefault();
        this.logoImage.focus();
        const rect = this.logoImage.getBoundingClientRect();
        this.grab = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        this.logoImage.setPointerCapture(e.pointerId);
    }

    drag(e) {
        if (!this.grab) return;
        const box = this.pictureBox(), r = this.logoRect(box.width, box.height), margin = box.width * .025;
        this.moveLogo((e.clientX - this.grab.x - box.left - margin) / (box.width - r.w - 2 * margin || 1),
            (e.clientY - this.grab.y - box.top - margin) / (box.height - r.h - 2 * margin || 1));
    }

    endDrag() {
        if (this.grab) this.saveLogo();
        this.grab = null;
    }

    moveWithKeys(e) {
        const step = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.code];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation(); // the arrows move the logo here, not the scroll speed
        this.moveLogo(this.logoPlace.x + step[0], this.logoPlace.y + step[1]);
        this.saveLogo();
    }

    bindEvents() {
        const image = this.logoImage;
        this.subtitleButton.addEventListener("click", () => this.toggleSubtitles());
        this.logoButton.addEventListener("click", () => image.getAttribute("src") ? this.removeLogo() : this.logoInput.click());
        this.logoInput.addEventListener("change", () => this.readLogoFile());
        image.addEventListener("load", () => {
            this.showTools();
            this.saveLogo();
            if (filming()) toast("Drag the logo to where you want it");
        });
        image.addEventListener("error", () => { this.removeLogo(); toast("Could not use that image"); });
        image.addEventListener("pointerdown", e => this.startDrag(e));
        image.addEventListener("pointermove", e => this.drag(e));
        for (const type of ["pointerup", "pointercancel"]) image.addEventListener(type, () => this.endDrag());
        image.addEventListener("keydown", e => this.moveWithKeys(e));
        const place = () => { this.placeLogo(); this.placeBubble(); };
        addEventListener("resize", place);
        preview.addEventListener("resize", place);
    }
}

const overlay = new Overlay();
