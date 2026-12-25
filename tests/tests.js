// Runs inside index.html (see run_tests.py), with a fresh browser profile.
addEventListener("load", () => setTimeout(async () => {
    const ok = (name, value) => console.log((value ? "PASS " : "FAIL ") + name);
    const sleep = ms => new Promise(done => setTimeout(done, ms));
    const click = action => document.querySelector(`[data-action="${action}"]`).click();
    const key = (code, repeat) => document.body.dispatchEvent(new KeyboardEvent("keydown", { code, repeat, bubbles: true }));
    const long = Array(30).fill("A line of the speech that is long enough to wrap on screen.").join("\n\n");

    try {
        useText(long);
        ok("loads a script", ready && speech.textContent === long);
        const top = position;
        click("next"); ok("forward", position < top);
        click("back"); ok("back", position === top);
        click("faster"); ok("faster", speed.value === "25");
        click("bigger"); ok("bigger text", fontSize === 52 || fontSize === 34);

        playButton.click(); ok("countdown", $("countdown").textContent === "3");
        key("Space", true); ok("held Space is ignored", !!countTimer);
        await sleep(3500); ok("plays after countdown", playing);
        pause();

        moveBy(-1e7); restart(); ok("restart shows Play", playButton.textContent.includes("Play"));
        moveBy(-(startPos() - endPos()) / 2);
        speech.style.maxWidth = "400px"; dispatchEvent(new Event("resize"));
        ok("resize keeps place", Math.abs(done() - 0.5) < 0.01);

        useText("New words");
        $("undo-button").click(); ok("undo restores script", speech.textContent === long);
        ok("markdown cleaned", stripMarkdown("# Hi **there**") === "Hi there");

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

        HTMLAnchorElement.prototype.click = function () {}; // no real download in tests
        await cameraOn(); ok("camera starts", !!camera && !recordButton.hidden);
        restart(); record(); ok("record waits for countdown", waiting && !recorder);
        pause(); ok("countdown can be cancelled", !waiting && !recorder);
        record(); await sleep(4500); ok("records after countdown", recorder?.state === "recording");
        pause(); ok("pausing text keeps recording", recorder?.state === "recording");
        record(); await sleep(1500); ok("stop gives a video", !recorder && saveLink.href.startsWith("blob:") && /\.(mp4|webm)$/.test(saveLink.download));
        cameraOff(); ok("camera stops", !camera && recordButton.hidden);

        await cameraOn(); saveLink.removeAttribute("href");
        restart(); record(); await sleep(4500);
        camera.getTracks()[0].dispatchEvent(new Event("ended")); await sleep(1500);
        ok("lost camera saves the video and switches off", !camera && !recorder && saveLink.href.startsWith("blob:"));

        let threw = false;
        try { applyConfig("{}"); } catch { threw = true; }
        ok("rejects a file without a script", threw);

        useText("a\r\n\r\n\r\nb");
        ok("cleans up line endings and blank lines", speech.textContent === "a\n\nb");
        await openFile(new File(["x"], "a.exe"));
        ok("rejects unsupported file types", !$("toast").hidden && $("toast-text").textContent.includes("use a .txt, .md or .json file"));

        const stub = (object, name, value) => Object.defineProperty(object, name, { value, configurable: true, writable: true });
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
    } catch (error) {
        ok("no crash: " + error.message, false);
    }
    console.log("DONE");
}, 600));
