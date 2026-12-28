// Runs inside index.html (see run_tests.py), with a fresh browser profile.
addEventListener("load", () => setTimeout(async () => {
    const ok = (name, value) => console.log((value ? "PASS " : "FAIL ") + name);
    const sleep = ms => new Promise(done => setTimeout(done, ms));
    const click = action => document.querySelector(`[data-action="${action}"]`).click();
    const key = (code, repeat) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code, repeat, bubbles: true }));
    const long = Array(30).fill("A line of the speech that is long enough to wrap on screen.").join("\n\n");

    try {
        ok("recording timestamp uses local time after midnight",
            recordingTimestamp(new Date(2026, 0, 2, 0, 5, 9)) === "2026-01-02T00-05-09");
        ok("every icon button has a name and an existing icon",
            [...document.querySelectorAll(".dock button, .github button, .github a")].every(button => button.textContent.trim()
                && document.querySelector(button.querySelector("use").getAttribute("href"))));
        ready = false; render();
        ok("first visit offers the next step", !$("welcome").hidden);
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const particles = document.querySelector("canvas.particles");
        const mouse = pointerType => dispatchEvent(new PointerEvent("pointermove", { pointerType, clientX: innerWidth, clientY: 0 }));
        await sleep(50);
        ok("particles move behind the welcome", !!particles.dataset.running === !reduced);
        mouse("mouse");
        ok("welcome card tilts towards the mouse", !!$("welcome").style.getPropertyValue("--tilt-y") === !reduced);
        mouse("touch");
        ok("a finger does not tilt the card", !$("welcome").style.getPropertyValue("--tilt-y"));
        $("countdown").textContent = "3";
        await sleep(0);
        ok("countdown number flips in", $("countdown").getAnimations().length === (reduced ? 0 : 1));
        $("countdown").textContent = "";
        const emailLabel = document.querySelector('[data-network="email"] [data-i18n]');
        ok("the Email label is not drawn as a second icon", getComputedStyle(emailLabel).borderRadius === "0px");
        click("sample");
        ok("sample script loads and hides the welcome", ready && speech.textContent === SAMPLE && $("welcome").hidden);
        await sleep(50);
        ok("particles stop when a script is shown", !particles.dataset.running);
        target.value = "60"; target.dispatchEvent(new Event("change"));
        ok("target length says over or under", /(over|under|fits).* 60 s/.test($("fit").textContent));
        target.value = "0"; render();
        ok("no target says nothing", $("fit").textContent === "");
        key("KeyG");
        ok("G shows the 9:16 guide", !$("frame").hidden && $("frame").dataset.label === "9:16");
        const box = $("frame").getBoundingClientRect();
        ok("guide keeps its shape", Math.abs(box.width / box.height - 9 / 16) < 0.01);
        key("KeyG"); key("KeyG"); click("frame");
        ok("guide cycles back to off", $("frame").hidden && frameShape === "off");
        $("phone-button").click(); ok("phone button shows the QR code", $("phone").open && !!$("phone").querySelector("svg.qr"));
        $("phone").close();
        $("demo-button").click(); ok("demo button opens the video", $("demo").open && demoVideo.getAttribute("src") === "assets/media/demo.mp4");
        $("demo").close();
        ok("double-click use does not register a worker or manifest", location.protocol === "file:"
            && !document.querySelector('link[rel="manifest"]') && !navigator.serviceWorker?.controller);
        ok("install button waits for the browser to offer it", installButton.hidden);
        let prompted = false;
        const offer = Object.assign(new Event("beforeinstallprompt"), { prompt: () => prompted = true });
        dispatchEvent(offer); ok("install button appears when offered", !installButton.hidden);
        installButton.click(); ok("install button asks the browser to install", prompted && installButton.hidden);
        showClock(new Date(2026, 0, 2, 15, 7));
        ok("clock shows the local time and date", /(3|15):07/.test($("clock-time").textContent) && /2/.test($("clock-date").textContent));
        showClock();
        ok("page carries the project name and logo", document.title === "Jm Teleprompter" && !!document.querySelector('link[rel="icon"][href="assets/icons/icon.svg"]'));
        ok("logo stays on screen beside the clock", $("brand").naturalWidth > 0
            && $("brand").getBoundingClientRect().right <= $("clock").getBoundingClientRect().left);
        useText(long);
        ok("top bar links to the help page", document.querySelector("#docs-link").getAttribute("href") === "docs/index.html");
        ok("loads a script", ready && speech.textContent === long);
        ok("no stylesheet or script comes from another site", [...document.querySelectorAll("link[rel=stylesheet], script[src]")].every(el => new URL(el.href || el.src).origin === location.origin));
        const wpm0 = parseInt($("wpm").textContent, 10);
        ok("shows WPM for loaded script", wpm0 > 0 && $("wpm").textContent.endsWith(" WPM"));
        const top = position;
        click("next"); ok("forward", position < top);
        click("back"); ok("back", position === top);
        click("faster"); ok("faster", speed.value === "25");
        const wpmFaster = parseInt($("wpm").textContent, 10);
        ok("faster speed increases WPM", wpmFaster > wpm0);
        click("bigger"); ok("bigger text", fontSize === 52 || fontSize === 34);
        ok("bigger text decreases WPM", parseInt($("wpm").textContent, 10) < wpmFaster);
        const readingMask = () => getComputedStyle($("stage")).getPropertyValue("--reading-mask");
        const maskBefore = readingMask();
        setFont(fontSize + 8);
        ok("reading line highlight follows the text size",
            /calc\(35%/.test(maskBefore) && readingMask() !== maskBefore);
        setFont(fontSize - 8);

        const beforeKeyFont = fontSize;
        key("Equal"); ok("+ makes text bigger", fontSize === beforeKeyFont + 4);
        key("Minus"); ok("- makes text smaller", fontSize === beforeKeyFont);
        key("NumpadAdd"); ok("numpad + makes text bigger", fontSize === beforeKeyFont + 4);
        key("NumpadSubtract"); ok("numpad - makes text smaller", fontSize === beforeKeyFont);

        playButton.click(); ok("countdown", $("countdown").textContent === "3");
        key("Space", true); ok("held Space is ignored", !!countTimer);
        await sleep(3500); ok("plays after countdown", playing);
        ok("play button shows the pause icon while playing", playButton.querySelector("use").getAttribute("href") === "#i-pause");
        await sleep(2600);
        key("PageDown"); ok("PageDown keeps controls hidden while playing", document.body.classList.contains("idle"));
        key("ArrowUp"); ok("ArrowUp shows controls while playing", !document.body.classList.contains("idle"));
        await sleep(2600); ok("controls hide again after speed change", document.body.classList.contains("idle"));
        pause();

        moveBy(-1e7); restart(); ok("restart shows Play", playButton.textContent.includes("Play"));
        moveBy(-(startPos() - endPos()) / 2);
        speech.style.maxWidth = "400px"; dispatchEvent(new Event("resize"));
        ok("resize keeps place", Math.abs(done() - 0.5) < 0.01);

        useText("New words");
        $("undo-button").click(); ok("undo restores script", speech.textContent === long);
        ok("markdown cleaned", stripMarkdown("# Hi **there**") === "Hi there");
        ok("code fences cleaned", stripMarkdown("```bash\necho hi\n```").trim() === "echo hi");
        ok("HTML comments cleaned", stripMarkdown("Hello <!-- note to self -->world") === "Hello world");
        ok("task boxes cleaned", stripMarkdown("- [ ] task\n- [x] done") === "task\ndone");
        ok("heading underlines cleaned", stripMarkdown("Title\n=====").trim() === "Title");

        const savedMirror = () => JSON.parse(localStorage.getItem("teleprompter-prefs") || "{}").mirror;
        key("KeyM");
        ok("mirror toggles on and saves", document.body.classList.contains("mirror") && savedMirror() === true);
        document.body.classList.remove("mirror");
        loadPrefs();
        ok("mirror restores on load", document.body.classList.contains("mirror"));
        key("KeyM");
        ok("mirror toggles off and saves", !document.body.classList.contains("mirror") && savedMirror() === false);
        click("mirror");
        ok("mirror button toggles on", document.body.classList.contains("mirror"));
        click("mirror");
        ok("mirror button toggles off", !document.body.classList.contains("mirror"));

        ok("extension follows the recording type",
            extensionFor("video/mp4;codecs=avc1,mp4a.40.2") === "mp4" && extensionFor("audio/mp4;codecs=mp4a.40.2") === "m4a"
            && extensionFor("audio/ogg;codecs=opus") === "ogg" && extensionFor("audio/webm;codecs=opus") === "webm" && extensionFor("") === "webm");

        HTMLAnchorElement.prototype.click = function () {}; // no real download in tests
        const supported = () => [...formatSelect.options].every(option => MediaRecorder.isTypeSupported(option.value));
        const until = async test => { for (let i = 0; i < 50 && !test(); i++) await sleep(100); };
        cameraButton.click(); await until(() => filming() && !opening);
        ok("Camera button starts the camera", !!stream && !recordButton.hidden);
        ok("format list has only video formats this browser records",
            formatSelect.options.length > 0 && supported() && [...formatSelect.options].every(option => option.value.startsWith("video/")));
        ok("MP4 keeps working when the picture changes size",
            !MediaRecorder.isTypeSupported("video/mp4;codecs=avc3,mp4a.40.2") || formatSelect.options[0].value.includes("avc3"));
        ok("format list is shown only when there is a choice", formatSelect.hidden === (formatSelect.options.length < 2));
        restart(); recordButton.click(); ok("Record button waits for countdown", waiting && !recorder);
        pause(); ok("countdown can be cancelled", !waiting && !recorder);
        record(); await sleep(4500); ok("records after countdown", recorder?.state === "recording");
        ok("format cannot change while recording", formatSelect.disabled);
        pause(); ok("pausing text keeps recording", recorder?.state === "recording");
        record(); await sleep(1500);
        ok("stop gives a video", !recorder && saveLink.href.startsWith("blob:") && /\.(mp4|webm)$/.test(saveLink.download) && saveLink.textContent === "Save video");
        ok("a finished take opens for review", $("take").open && unsaved && takeVideo.src === saveLink.href);
        $("take").close(); record(); await sleep(200);
        ok("an unsaved take is shown again, not replaced", $("take").open && !recorder && !waiting);
        $("take-save").click(); ok("saving closes the review", !$("take").open && !unsaved);
        ok("format can change again after recording", !formatSelect.disabled);
        turnOff(); ok("camera stops", !stream && recordButton.hidden);

        await cameraOn(); saveLink.removeAttribute("href");
        restart(); record(); await sleep(4500);
        stream.getTracks()[0].dispatchEvent(new Event("ended")); await sleep(1500);
        ok("lost camera keeps the video and switches off", !stream && !recorder && saveLink.href.startsWith("blob:") && $("take").open);
        deleteTake(); ok("deleting a take removes it", !unsaved && saveLink.hidden && !saveLink.hasAttribute("href") && !$("take").open);

        micButton.click(); await until(() => stream && !filming() && !opening);
        ok("Microphone button starts the microphone without the camera",
            !!stream && stream.getVideoTracks().length === 0 && !recordButton.hidden && !document.body.classList.contains("filming") && micButton.textContent === "Microphone off");
        ok("format list has only audio formats this browser records",
            formatSelect.options.length > 0 && supported() && [...formatSelect.options].every(option => option.value.startsWith("audio/")));
        const lastFormat = formatSelect.options[formatSelect.options.length - 1].value;
        formatSelect.value = lastFormat;
        restart(); record(); await sleep(4500); ok("records audio after countdown", recorder?.state === "recording");
        ok("recorder uses the chosen format", recorder.mimeType.split(";")[0] === lastFormat.split(";")[0]);
        record(); await sleep(1500);
        ok("stop gives an audio file in the chosen format",
            !recorder && saveLink.href.startsWith("blob:") && saveLink.download.endsWith("." + extensionFor(lastFormat)) && saveLink.textContent === "Save audio");
        saveTake();
        await cameraOn();
        let heard = 0;
        for (let i = 0; i < 30; i++) { await sleep(100); heard = Math.max(heard, +micLevel.getAttribute("aria-valuenow")); }
        ok("microphone level meter moves with sound", !micLevel.hidden && heard > 0);
        ok("camera switches the microphone off", stream.getVideoTracks().length === 1 && micButton.textContent === "Microphone" && cameraButton.textContent === "Camera off");
        await micOn();
        ok("microphone switches the camera off", stream.getVideoTracks().length === 0 && cameraButton.textContent === "Camera" && !document.body.classList.contains("filming"));
        turnOff(); ok("microphone stops", micLevel.hidden && !stream && recordButton.hidden && micButton.textContent === "Microphone");

        const db = await openChunkStore();
        let leftInDb = -1;
        if (db) {
            leftInDb = await new Promise(resolve => {
                const req = db.transaction(CHUNK_STORE, "readonly").objectStore(CHUNK_STORE).count();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(-1);
            });
            db.close();
        }
        ok("chunk store is cleaned up after saving", !db || leftInDb === 0);

        let threw = false;
        try { applyConfig("{}"); } catch { threw = true; }
        ok("rejects a file without a script", threw);

        useText("a\r\n\r\n\r\nb");
        ok("cleans up line endings and blank lines", speech.textContent === "a\n\nb");
        await openFile(new File(["x"], "a.exe"));
        ok("rejects unsupported file types", !$("toast").hidden && $("toast-text").textContent.includes("use a .txt, .md or .json file"));

        const stub = (object, name, value) => Object.defineProperty(object, name, { value, configurable: true, writable: true });

        const realIDB = window.indexedDB;
        stub(window, "indexedDB", null);
        await cameraOn(); saveLink.removeAttribute("href");
        restart(); record(); await sleep(4500);
        record(); await sleep(1500);
        ok("falls back to memory when IndexedDB is unavailable", !recorder && saveLink.href.startsWith("blob:"));
        deleteTake();
        turnOff();
        stub(window, "indexedDB", realIDB);
        const day = 24 * 60 * 60 * 1000, store = await openChunkStore();
        const count = () => new Promise(resolve => {
            const req = store.transaction(CHUNK_STORE).objectStore(CHUNK_STORE).count();
            req.onsuccess = () => resolve(req.result);
        });
        await putChunk(store, `${Date.now() - 2 * day}-old`, 0, new Blob(["x"]));
        await putChunk(store, `${Date.now()}-new`, 0, new Blob(["x"]));
        await dropOldChunks();
        ok("chunks left by an old closed tab are deleted, recent ones kept", await count() === 1);
        await dropOldChunks(Date.now() + 2 * day);
        store.close();

        save(new Blob(["x"], { type: "video/webm" }), true);
        ok("a partly lost take says it is incomplete", $("take").open && !$("take-warning").hidden);
        deleteTake();
        save(new Blob([]), true);
        ok("a lost take says why", $("toast-text").textContent === "The recording could not be read from browser storage");

        if (navigator.wakeLock) {
            const realRequest = navigator.wakeLock.request;
            let asked = 0;
            stub(navigator.wakeLock, "request", () => { asked++; return Promise.reject(new Error("test")); });
            recorder = { state: "inactive" };
            document.dispatchEvent(new Event("visibilitychange"));
            recorder = null;
            stub(navigator.wakeLock, "request", realRequest);
            ok("returning to the tab asks to keep the screen on again", asked === 1);
        }

        click("sample");
        const beforeZoom = position;
        dispatchEvent(new WheelEvent("wheel", { deltaY: 100, ctrlKey: true }));
        ok("zooming with Ctrl+wheel does not move the script", position === beforeZoom);
        const pace = speed.value;
        widthInput.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp", bubbles: true }));
        ok("Up on the width slider leaves the speed alone", speed.value === pace);

        await cameraOn();
        await sleep(500);
        const tall = Object.assign(document.createElement("canvas"), { width: 100, height: 400 });
        overlay.drawFrame(tall.getContext("2d"), tall);
        const barPixel = tall.getContext("2d").getImageData(50, 2, 1, 1).data;
        ok("a camera of another shape gets black bars, not stretched", barPixel[0] + barPixel[1] + barPixel[2] === 0 && barPixel[3] === 255);
        turnOff();

        const nav = document.querySelector(".github");
        toast("Script loaded", () => {});
        const undoBox = $("undo-button").getBoundingClientRect();
        nav.style.cssText = `top:${undoBox.top}px;left:${undoBox.left}px;right:auto`;
        ok("the top buttons cannot cover Undo",
            document.elementFromPoint(undoBox.left + 5, undoBox.top + 5) === $("undo-button"));
        nav.style.cssText = "";

        openEditor(); $("editor-text").value = "typed, then Escape";
        $("editor").close(); await sleep(100); openEditor();
        ok("Escape keeps the typed text", $("editor-text").value === "typed, then Escape");
        $("editor").close("cancel"); await sleep(100); openEditor();
        ok("Cancel discards it", $("editor-text").value === speech.textContent);
        $("editor").close("cancel"); await sleep(100);

        // the floating script, with an iframe standing in for the floating window
        const floating = document.body.appendChild(document.createElement("iframe"));
        floating.style.cssText = "position:fixed;left:0;top:0;width:480px;height:320px;visibility:hidden";
        popout.requestWindow = async () => floating.contentWindow;
        const inPopout = selector => floating.contentDocument.querySelector(selector);
        const press = code => floating.contentDocument.body.dispatchEvent(new floating.contentWindow.KeyboardEvent("keydown", { code, bubbles: true }));
        const hideTab = () => {
            Object.defineProperty(document, "hidden", { value: true, configurable: true });
            document.dispatchEvent(new Event("visibilitychange"));
        };
        ok("no floating button where the browser cannot float a window",
            $("popout-button").hidden === !("documentPictureInPicture" in window));
        useText(long);
        await popout.open();
        ok("the floating window shows the script", inPopout(".popout-speech").textContent === speech.textContent);
        moveBy(-(startPos() - endPos()) / 2);
        const size = parseFloat(inPopout(".popout-speech").style.fontSize);
        const half = floating.contentWindow.innerHeight * .35 - (inPopout(".popout-speech").offsetHeight - size * 1.6) / 2;
        const offset = parseFloat(inPopout(".popout-speech").style.transform.slice("translateY(".length));
        ok("the floating window follows the scroll", size > 0 && Math.abs(offset - half) < 2);
        useText("New words");
        ok("a new script replaces the floating text", inPopout(".popout-speech").textContent === "New words");

        useText(long);
        start();
        ok("the countdown shows in the floating window", inPopout(".popout-count").textContent === "3");
        pause(); run();
        const from = position;
        hideTab(); await sleep(500);
        ok("a hidden tab keeps scrolling while the floating window is open", playing && position < from);
        press("Space");
        ok("Space in the floating window pauses", !playing);
        $("share").showModal();
        press("Space");
        ok("floating keys work while a dialog is open in the tab", playing || !!countTimer);
        pause(); $("share").close();
        inPopout('[data-pop="toggle"]').click();
        ok("the floating play button starts it again", playing || !!countTimer);
        pause(); run();
        floating.contentWindow.dispatchEvent(new floating.contentWindow.Event("pagehide"));
        ok("closing the floating window pauses", !playing && !popout.window);
        delete document.hidden;
        run(); await sleep(300);
        ok("the script scrolls again in the tab afterwards", playing);
        hideTab();
        ok("a hidden tab still pauses without the floating window", !playing);
        delete document.hidden;
        floating.remove();

        // screen recording, with a drawn canvas standing in for the shared screen
        const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        const board = Object.assign(document.createElement("canvas"), { width: 640, height: 360 });
        let tick = 0, sharedScreen;
        const painting = setInterval(() => board.getContext("2d").fillRect(tick++ % 600, 0, 40, 40), 100);
        stub(navigator.mediaDevices, "getDisplayMedia", async () => sharedScreen = board.captureStream(10));
        const stand = document.body.appendChild(document.createElement("iframe"));
        popout.requestWindow = async () => stand.contentWindow;
        const couldFloat = !popout.button.hidden;
        popout.button.hidden = false;
        useText(long);
        await screenOn();
        ok("Share screen gives one screen picture and one microphone track",
            sharing() && stream.getVideoTracks().length === 1 && stream.getAudioTracks().length === 1);
        ok("the shared screen is not mirrored", getComputedStyle(preview).transform === "none");
        ok("no subtitle, logo or device buttons while sharing",
            overlay.subtitleButton.hidden && overlay.logoButton.hidden && devicesButton.hidden);
        restart(); record(); await sleep(100);
        ok("Record opens the floating script for a screen take", !!popout.window);
        await sleep(4400);
        sharedScreen.getVideoTracks()[0].dispatchEvent(new Event("ended")); await sleep(1500);
        ok("ending the share keeps the take", !sharing() && !recorder && $("take").open && /\.(mp4|webm)$/.test(saveLink.download));
        deleteTake();
        popout.close(); stand.remove(); popout.button.hidden = !couldFloat;

        await cameraOn();
        await screenOn();
        await sleep(800);
        ok("a camera that was on moves into a circle over the shared screen",
            sharing() && !bubble.hidden && bubble.srcObject.getVideoTracks().length === 1 && !bubble.srcObject.getAudioTracks().length);
        const composed = overlay.composeStream(stream);
        await sleep(500);
        const mixed = overlay.composer.canvas, circle = overlay.bubbleRect(mixed.width, mixed.height);
        const centre = () => [...mixed.getContext("2d").getImageData(circle.x + circle.size / 2, circle.y + circle.size / 2, 1, 1).data];
        ok("the recorded picture has the camera drawn over the screen",
            composed !== stream && composed.getAudioTracks().length === 1 && centre().slice(0, 3).some(v => v > 0));
        overlay.stopCompose();
        cameraButton.click();
        ok("Camera while sharing hides the circle and keeps sharing",
            sharing() && bubble.hidden && !bubble.srcObject && overlay.composeStream(stream) === stream);
        cameraButton.click(); await sleep(800);
        ok("Camera while sharing brings the circle back", sharing() && !bubble.hidden);
        const lens = bubble.srcObject.getVideoTracks()[0];
        turnOff();
        ok("ending the share switches the circle's camera off", bubble.hidden && lens.readyState === "ended");
        await screenOn();
        recorder = { state: "inactive" }; // the camera take before the share is still being saved
        await bubbleOn();
        recorder = null;
        ok("sharing during a camera take keeps the camera", !!bubble.srcObject);
        ok("the toolbar stays above the camera circle",
            +getComputedStyle(document.querySelector(".dock")).zIndex > +getComputedStyle(bubble).zIndex);
        turnOff();

        await cameraOn();
        stub(navigator.mediaDevices, "getDisplayMedia", async () => { throw new DOMException("no", "NotAllowedError"); });
        await screenOn();
        ok("cancelling the picker leaves the camera on", filming() && !sharing());
        turnOff();
        stub(navigator.mediaDevices, "getDisplayMedia", async () => sharedScreen = board.captureStream(10));
        stub(navigator.mediaDevices, "getUserMedia", async () => { throw new DOMException("no", "NotAllowedError"); });
        await screenOn();
        ok("a refused microphone stops the screen capture", !sharing() && !stream && sharedScreen.getVideoTracks()[0].readyState === "ended");
        stub(navigator.mediaDevices, "getUserMedia", gum);
        clearInterval(painting);

        const links = [...document.querySelectorAll("[data-network]")];
        $("share-button").click();
        ok("share opens the share panel", $("share").open);
        ok("opened from a file, share links point to the live page",
            links.every(link => link.href.includes(encodeURIComponent(livePage))) && $("share-url").value === livePage);
        ok("every share link is a web or mail address", links.length === 7 && links.every(link => /^(https|mailto):/.test(link.href)));
        let copied = null;
        stub(navigator, "clipboard", { writeText: async text => { copied = text; } });
        await copyLink();
        ok("copy link copies the address", copied === livePage && copyButton.textContent.startsWith("Copied"));
        stub(navigator, "clipboard", { writeText: async () => { throw new Error("blocked"); } });
        await copyLink();
        ok("blocked clipboard selects the link to copy by hand",
            document.activeElement === $("share-url") && copyButton.textContent.startsWith("Press"));
        $("share").close();

        let shared = null;
        const realMatchMedia = window.matchMedia;
        stub(navigator, "share", async data => { shared = data; });
        window.matchMedia = () => ({ matches: true });
        $("share-button").click(); await sleep(0);
        ok("touch screens use the system share sheet", shared?.url === livePage && !$("share").open);
        stub(navigator, "share", async () => { throw new Error("not allowed"); });
        $("share-button").click(); await sleep(0);
        ok("a failed share sheet falls back to the panel", $("share").open);
        $("share").close();
        window.matchMedia = realMatchMedia;
        delete navigator.share;

        useText(long);
        await cameraOn();
        ok("subtitle and logo buttons appear with the camera", !overlay.subtitleButton.hidden && !overlay.logoButton.hidden);
        ok("subtitle is the line at the arrows", overlay.currentLine() && long.startsWith(overlay.currentLine().slice(0, 20)));
        const firstTop = overlay.speechLines()[0].at;
        moveBy(-(overlay.speechLines()[3].at - firstTop));
        ok("subtitle follows the scroll", overlay.currentLine() === overlay.speechLines()[3].text);
        overlay.subtitleButton.click(); ok("subtitles switch on", overlay.subtitles && overlay.subtitleButton.getAttribute("aria-pressed") === "true");
        overlay.logoImage.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#f00"/></svg>');
        await overlay.logoImage.decode(); await sleep(100);
        ok("logo shows over the picture", !overlay.logoImage.hidden && overlay.logoButton.textContent === "Remove logo");
        overlay.moveLogo(-5, 5); ok("logo stays inside the picture", overlay.logoPlace.x === 0 && overlay.logoPlace.y === 1);
        const speedBefore = speed.value;
        overlay.logoImage.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowUp", bubbles: true }));
        ok("arrow keys move the logo, not the speed", overlay.logoPlace.y < 1 && speed.value === speedBefore);
        restart(); record(); await sleep(4500);
        const spot = overlay.logoRect(overlay.composer?.canvas.width, overlay.composer?.canvas.height);
        const pixel = overlay.composer?.canvas.getContext("2d").getImageData(spot.x + spot.w / 2, spot.y + spot.h / 2, 1, 1).data;
        ok("logo is drawn into the recorded picture", recorder?.state === "recording" && pixel[0] > 200 && pixel[1] < 60);
        record(); await sleep(1500);
        ok("a take with subtitles and logo is saved", !overlay.composer && saveLink.href.startsWith("blob:") && $("take").open);
        ok("the microphone keeps working after the take", stream.getAudioTracks()[0].readyState === "live");
        deleteTake(); overlay.logoButton.click(); overlay.subtitleButton.click();
        ok("logo and subtitles can be removed", overlay.logoImage.hidden && !overlay.subtitles && !localStorage.getItem("teleprompter-logo"));
        turnOff(); ok("their buttons hide with the camera", overlay.subtitleButton.hidden && overlay.logoButton.hidden);

        const realGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        stub(navigator.mediaDevices, "getUserMedia", async constraints => {
            if (constraints.audio) throw Object.assign(new Error("no mic"), { name: "NotFoundError" });
            return realGetUserMedia(constraints);
        });
        await cameraOn();
        ok("camera starts without microphone and warns about no sound",
            !!stream && !recordButton.hidden && !$("toast").hidden && $("toast-text").textContent.includes("no sound"));
        turnOff();

        stub(navigator.mediaDevices, "getUserMedia", async () => {
            throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
        });
        await cameraOn();
        ok("refused permission keeps the permission message",
            !stream && $("toast-text").textContent.includes("Allow the camera and microphone"));
        await micOn();
        ok("refused microphone asks for the microphone only",
            !stream && $("toast-text").textContent.includes("Allow the microphone"));
        stub(navigator.mediaDevices, "getUserMedia", async () => {
            throw Object.assign(new Error("no mic"), { name: "NotFoundError" });
        });
        await micOn();
        ok("no microphone says so", !stream && $("toast-text").textContent.includes("No microphone found"));
        stub(navigator.mediaDevices, "getUserMedia", realGetUserMedia);

        // The real browser's fake source cannot model a removable USB camera.
        // List synthetic devices and map their ids onto the browser's fake
        // tracks, so preview/recording still exercise actual MediaStreams.
        const realEnumerateDevices = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices);
        const camera1 = { kind: "videoinput", deviceId: "cam-1", label: "Front camera" };
        const camera2 = { kind: "videoinput", deviceId: "cam-2", label: "USB camera" };
        const mic1 = { kind: "audioinput", deviceId: "mic-1", label: "Built-in microphone" };
        const mic2 = { kind: "audioinput", deviceId: "mic-2", label: "USB microphone" };
        const alias = { kind: "audioinput", deviceId: "default", label: "Default microphone" };
        let available = [camera1, camera2, mic1, mic2, alias];
        let mediaRequests = [], denyDevice = false;
        stub(navigator.mediaDevices, "enumerateDevices", async () => available);
        stub(navigator.mediaDevices, "getUserMedia", async constraints => {
            mediaRequests.push(constraints);
            if (denyDevice) throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
            const chosen = {};
            for (const [key, kind] of [["video", "videoinput"], ["audio", "audioinput"]]) {
                if (!constraints[key]) continue;
                const id = constraints[key]?.deviceId?.exact;
                if (id && !available.some(d => d.deviceId === id))
                    throw Object.assign(new Error("device removed"), { name: "OverconstrainedError" });
                chosen[key] = id || available.find(d => d.kind === kind && d.deviceId !== "default")?.deviceId;
            }
            const result = await realGetUserMedia({ video: !!constraints.video, audio: !!constraints.audio });
            for (const track of result.getTracks())
                stub(track, "getSettings", () => ({ deviceId: chosen[track.kind] }));
            return result;
        });
        ok("device choices are hidden before permission", devicesButton.hidden);
        await cameraOn();
        ok("multiple physical devices show both choices",
            !devicesButton.hidden && !$("camera-choice").hidden && !$("mic-choice").hidden
            && cameraDevice.options.length === 3 && micDevice.options.length === 3);
        devicesButton.click();
        ok("device control opens its compact dialog", devicesDialog.open);
        cameraDevice.value = "cam-2"; cameraDevice.dispatchEvent(new Event("change"));
        await until(() => !opening);
        ok("choosing a camera requests its exact device id and preserves microphone",
            stream?.getVideoTracks()[0]?.getSettings().deviceId === "cam-2"
            && stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-1"
            && mediaRequests.at(-1).video.deviceId?.exact === "cam-2"
            && devicesDialog.open);
        micDevice.value = "mic-2"; micDevice.dispatchEvent(new Event("change"));
        await until(() => !opening);
        ok("choosing microphone preserves selected camera",
            stream?.getVideoTracks()[0]?.getSettings().deviceId === "cam-2"
            && stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-2"
            && mediaRequests.at(-1).audio.deviceId?.exact === "mic-2");
        devicesDialog.close();
        turnOff();
        devicePrefs = loadDevicePrefs(); // same read performed on every page load
        await cameraOn();
        ok("device choices are remembered across a fresh preference load",
            cameraDevice.value === "cam-2" && micDevice.value === "mic-2"
            && stream.getVideoTracks()[0].getSettings().deviceId === "cam-2"
            && stream.getAudioTracks()[0].getSettings().deviceId === "mic-2");
        restart();
        record();
        ok("device switching is disabled during countdown",
            waiting && devicesButton.disabled && cameraDevice.disabled && micDevice.disabled);
        pause();
        ok("device switching is restored when countdown is cancelled", !devicesButton.disabled);
        beginRecording();
        const recordedStream = stream, requestsBefore = mediaRequests.length;
        cameraDevice.value = "cam-1"; cameraDevice.dispatchEvent(new Event("change"));
        micDevice.value = "mic-1"; micDevice.dispatchEvent(new Event("change"));
        await sleep(100);
        ok("recording cannot switch devices even on a programmatic change",
            recorder?.state === "recording" && stream === recordedStream
            && mediaRequests.length === requestsBefore && devicesButton.disabled && cameraDevice.disabled && micDevice.disabled);
        stopRecording(); await until(() => !recorder);
        ok("device switching is restored after recording", !devicesButton.disabled);
        deleteTake();
        turnOff();
        available = [camera1, mic1, mic2, alias]; // selected camera unplugged
        await cameraOn();
        ok("unplugged saved camera falls back to default while keeping microphone",
            stream?.getVideoTracks()[0]?.getSettings().deviceId === "cam-1"
            && stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-2"
            && $("camera-choice").hidden && !$("mic-choice").hidden
            && loadDevicePrefs().video === "");
        turnOff();
        available = [camera1, mic1, alias]; // selected microphone unplugged too
        await micOn();
        ok("unplugged saved microphone falls back to default and one-device list stays hidden",
            stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-1"
            && devicesButton.hidden && $("camera-choice").hidden && $("mic-choice").hidden
            && loadDevicePrefs().audio === "");
        turnOff(); await cameraOn();
        ok("one physical camera and microphone (plus default alias) do not add a dock control",
            filming() && devicesButton.hidden);
        turnOff();
        available = [camera1, camera2, mic1, mic2, alias];
        await micOn();
        ok("voice-only mode offers only microphone selection", $("camera-choice").hidden && !$("mic-choice").hidden);
        micDevice.value = "mic-2"; micDevice.dispatchEvent(new Event("change"));
        await until(() => !opening);
        ok("voice-only microphone choice requests the selected mic without video",
            !filming() && stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-2"
            && !mediaRequests.at(-1).video);
        const beforeMissing = stream.getTracks();
        available = [camera1, camera2, mic1, alias]; // stale option, removed before selection
        micDevice.value = "mic-2"; micDevice.dispatchEvent(new Event("change"));
        await until(() => !opening);
        ok("device unplugged during selection falls back and releases replaced tracks",
            stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-1"
            && beforeMissing.every(track => track.readyState === "ended")
            && devicesButton.hidden && loadDevicePrefs().audio === "");
        turnOff();
        available = [camera1, camera2, mic1, mic2, alias];
        await micOn({ ...devicePrefs, audio: "mic-2" });
        const beforeDenied = stream.getTracks();
        denyDevice = true;
        micDevice.value = "mic-1"; micDevice.dispatchEvent(new Event("change"));
        await until(() => !opening);
        ok("rejected device selection releases tracks and retains previous preference",
            !stream && beforeDenied.every(track => track.readyState === "ended")
            && recordButton.hidden && devicesButton.hidden && !micButton.disabled
            && loadDevicePrefs().audio === "mic-2");
        denyDevice = false;
        await micOn();
        ok("reopening after selection denial still uses previous choice",
            stream?.getAudioTracks()[0]?.getSettings().deviceId === "mic-2");
        turnOff();
        localStorage.removeItem("teleprompter-devices");
        devicePrefs = loadDevicePrefs();
        stub(navigator.mediaDevices, "enumerateDevices", realEnumerateDevices);
        stub(navigator.mediaDevices, "getUserMedia", realGetUserMedia);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ speed: 45, fontSize: 64 }));
        speed.value = "20";
        setFont(48);
        loadPrefs();
        ok("speed and text size restore on load", speed.value === "45" && fontSize === 64);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ speed: "fast", fontSize: "big" }));
        loadPrefs();
        ok("bad string prefs are ignored", speed.value === "45" && fontSize === 64);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ speed: null, fontSize: null }));
        loadPrefs();
        ok("null prefs are ignored", speed.value === "45" && fontSize === 64);

        localStorage.setItem("teleprompter-prefs", "{broken");
        loadPrefs();
        ok("broken JSON prefs are ignored without a crash", speed.value === "45" && fontSize === 64);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ fontSize: 5 }));
        loadPrefs();
        ok("text size clamps to minimum 20", fontSize === 20);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ fontSize: 200 }));
        loadPrefs();
        ok("text size clamps to maximum 100", fontSize === 100);

        const realInnerWidth = innerWidth;
        stub(window, "innerWidth", 1000);
        applyConfig(JSON.stringify({ script: "Wide screen", speed: 55, fontSize: 72 }));
        ok("JSON script applies speed and fontSize on wide screens", speed.value === "55" && fontSize === 72);

        stub(window, "innerWidth", 700);
        setFont(40);
        applyConfig(JSON.stringify({ script: "Small screen", speed: 60, fontSize: 80 }));
        ok("JSON script uses speed and ignores fontSize on screens 700px or less", speed.value === "60" && fontSize === 40);
        stub(window, "innerWidth", realInnerWidth);

        useText(long);
        moveBy(-(startPos() - endPos()) / 2);
        widthInput.value = "32";
        widthInput.dispatchEvent(new Event("input"));
        const savedWidth = () => JSON.parse(localStorage.getItem("teleprompter-prefs") || "{}").columnWidth;
        ok("width slider updates columnWidth, max-width and saves",
            columnWidth === 32 && speech.style.maxWidth === "32em" && savedWidth() === 32);
        ok("changing width keeps place", Math.abs(done() - 0.5) < 0.01);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ columnWidth: 30 }));
        setWidth(22);
        loadPrefs();
        ok("column width restores on load", columnWidth === 30 && speech.style.maxWidth === "30em");

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ columnWidth: "wide" }));
        loadPrefs();
        ok("bad string column width is ignored", columnWidth === 30);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ columnWidth: null }));
        loadPrefs();
        ok("null column width is ignored", columnWidth === 30);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ columnWidth: 4 }));
        loadPrefs();
        ok("column width clamps to minimum 10", columnWidth === 10);

        localStorage.setItem("teleprompter-prefs", JSON.stringify({ columnWidth: 80 }));
        loadPrefs();
        ok("column width clamps to maximum 40", columnWidth === 40);
        setWidth(22);

        useText(long);
        const wpmLong = parseInt($("wpm").textContent, 10);
        useText(Array(30).fill("Supercalifragilisticexpialidocious internationalization telecommunications.").join("\n\n"));
        const wpmOther = parseInt($("wpm").textContent, 10);
        ok("changing script updates WPM", wpmOther > 0 && wpmOther !== wpmLong);

        useText("Hi"); ok("single-line script hides WPM", $("wpm").textContent === "");
        ready = false; render(); ok("unloaded script hides WPM", $("wpm").textContent === "");
        ready = true; speech.textContent = ""; render();
        ok("empty script hides WPM", $("wpm").textContent === "");
        ready = false; render();
        let emptyThrew = false;
        try { useText(""); } catch { emptyThrew = true; }
        ok("rejects empty script without showing WPM", emptyThrew && $("wpm").textContent === "");

        const bodyFont = getComputedStyle(document.body).fontFamily;
        ok("font list keeps Atkinson Hyperlegible first and adds Noto Sans Bengali",
            bodyFont.indexOf("Atkinson Hyperlegible") < bodyFont.indexOf("Noto Sans Bengali")
            && bodyFont.includes("Atkinson Hyperlegible"));
        const banglaFont = await document.fonts.load('700 48px "Noto Sans Bengali"', "নমস্কার");
        ok("Bangla font loads locally", banglaFont.length > 0 && banglaFont.every(f => f.status === "loaded"));
        useText("নমস্কার ও স্বাগতম!\n\nএটি একটি নমুনা স্ক্রিপ্ট।");
        setFont(20);
        const banglaSmall = speech.getBoundingClientRect().height;
        setFont(100);
        const banglaLarge = speech.getBoundingClientRect().height;
        ok("Bangla text renders at all text sizes", banglaSmall > 0 && banglaLarge > banglaSmall);
        setFont(48);
        // Switch languages without loading, resetting or translating the user's script.
        useText(long);
        moveBy(-(startPos() - endPos()) / 2);
        target.value = "60";
        setFrame("9:16");
        const savedScript = localStorage.getItem("teleprompter");
        const savedPosition = position;
        const savedSettings = [speed.value, fontSize, columnWidth, target.value, frameShape];
        const chooseLanguage = value => {
            languageSelect.value = value;
            languageSelect.dispatchEvent(new Event("change"));
        };
        chooseLanguage("pt-BR");
        ok("Portuguese UI and document language", document.documentElement.lang === "pt-BR"
            && document.title === "Jm Teleprompter"
            && $("welcome").querySelector("h1").textContent === "Adicione seu roteiro"
            && $("editor-text").placeholder.startsWith("Cole ou digite")
            && languageSelect.getAttribute("aria-label") === "Idioma"
            && playButton.textContent.trim() === "Reproduzir");
        ok("language change preserves script, settings and place", speech.textContent === long
            && localStorage.getItem("teleprompter") === savedScript && position === savedPosition
            && JSON.stringify(savedSettings) === JSON.stringify([speed.value, fontSize, columnWidth, target.value, frameShape]));
        ok("Portuguese status, frame guide and current toast",
            $("wpm").textContent.endsWith(" PPM") && $("time-left").textContent.startsWith("Restam ")
            && /acima|abaixo|Cabe em/.test($("fit").textContent)
            && document.querySelector('[data-action="frame"] .tip').textContent === "Guia de enquadramento: 9:16"
            && $("toast-text").textContent === "Roteiro carregado");
        await openFile(new File(["x"], "example.exe"));
        ok("Portuguese file error preserves filename", $("toast-text").textContent
            === "Não foi possível abrir example.exe: use um arquivo .txt, .md ou .json");
        stub(navigator.mediaDevices, "getUserMedia", async () => {
            throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
        });
        await cameraOn();
        ok("Portuguese camera permission error", $("toast-text").textContent.startsWith("Permita o acesso à câmera"));
        stub(navigator.mediaDevices, "getUserMedia", realGetUserMedia);
        await micOn();
        ok("Portuguese active microphone label", micButton.textContent === "Desligar microfone");
        chooseLanguage("en");
        ok("English is restored without turning the microphone off", !!stream && micButton.textContent === "Microphone off"
            && document.documentElement.lang === "en" && $("wpm").textContent.endsWith(" WPM"));
        turnOff();
        chooseLanguage("pt-BR");
        openSharePanel();
        ok("Portuguese share panel and links", $("share-title").textContent === "Compartilhar o Jm Teleprompter"
            && decodeURIComponent(shareDialog.querySelector('[data-network="x"]').href).includes("Um teleprompter gratuito"));
        stub(navigator, "clipboard", { writeText: async () => {} });
        await copyLink();
        ok("Portuguese copy confirmation", copyButton.textContent === "Copiado ✓");
        shareDialog.close();
        ok("language choice saved", localStorage.getItem("teleprompter-language") === "pt-BR");
        setLanguage("unsupported");
        ok("unknown language falls back to English", document.documentElement.lang === "en" && document.documentElement.dir === "ltr");
        setLanguage(localStorage.getItem("teleprompter-language"));
        ok("saved language restores", languageSelect.value === "pt-BR" && document.documentElement.lang === "pt-BR");
        const holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
        ok("every string has all five extra translations", Object.keys(more).length === Object.keys(ptBR).length
            && Object.keys(ptBR).every(key => more[key]?.length === moreLanguages.length
                && more[key].every(text => text && holes(text) === holes(key))));
        ok("language menu lists every language",
            [...languageSelect.options].map(o => o.value).join() === ["en", "pt-BR", ...moreLanguages].join());
        chooseLanguage("ar");
        ok("Arabic reads right to left, the script follows its own text",
            document.documentElement.dir === "rtl" && speech.dir === "auto"
            && getComputedStyle(speech).direction === "ltr"
            && $("welcome").querySelector("h1").textContent === more["Add your speech"][4]);
        chooseLanguage("en");
        ok("English choice is saved again", localStorage.getItem("teleprompter-language") === "en");
        setFrame("off");

        // Ticker: one line across the top that moves sideways
        const paragraph = Array(30).fill("A line of the speech that keeps going without a break.").join(" ");
        useText(paragraph);
        const pageTravel = startPos() - endPos(), pageWpm = wordsPerMinute();
        moveBy(-pageTravel / 2);
        const before = place;
        toggleTicker();
        ok("ticker puts the script on one line and keeps your place", speech.getBoundingClientRect().height < fontSize * 2
            && Math.abs(place - before) < .01 && speech.style.transform.startsWith("translateX("));
        ok("ticker reads at about the same pace", Math.abs(wordsPerMinute() - pageWpm) < pageWpm * .5);
        ok("ticker hides the corner links", getComputedStyle(document.querySelector(".github")).display === "none");
        const pieces = overlay.speechLines();
        ok("ticker subtitles are short pieces", pieces.length > 1
            && pieces.every(piece => piece.text.length < 120) && overlay.currentLine().length > 0);
        ok("ticker choice saved", JSON.parse(localStorage.getItem("teleprompter-prefs")).ticker === true);
        useText("مرحبا بكم في هذا النص التجريبي الطويل");
        ok("right-to-left script starts from the right", speech.getBoundingClientRect().right > innerWidth * .5
            && Math.abs(speech.getBoundingClientRect().right - (innerWidth - startPos())) < 2);
        toggleTicker();
        ok("ticker off restores the page", !isTicker() && speech.style.transform.startsWith("translateY("));

    } catch (error) {
        ok("no crash: " + error.message, false);
    }
    console.log("DONE");
}, 600));
