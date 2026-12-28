// This controller is outside the app's service worker scope (see run_tests.py).
(async () => {
    const ok = (name, value) => console.log((value ? "PASS " : "FAIL ") + name);
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const until = async (test, description) => {
        for (let i = 0; i < 250; i++) {
            if (await test()) return;
            await sleep(100);
        }
        throw new Error("timed out: " + description);
    };
    const state = (offline, release = false) => fetch("/test-state", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offline, release })
    });
    const frame = document.getElementById("app");
    const open = path => new Promise(resolve => {
        frame.addEventListener("load", resolve, { once: true });
        frame.src = path;
    });
    const app = () => frame.contentWindow;
    const doc = () => frame.contentDocument;
    const get = name => doc().getElementById(name);
    const asset = name => app().fetch(new URL(name, app().location.href));
    const scope = location.origin + "/app/";
    const prefix = "video-teleprompter:" + scope + ":";

    try {
        await open("/app/");
        await until(() => !!app().navigator.serviceWorker.controller, "first visit is controlled");
        const registration = await app().navigator.serviceWorker.ready;
        ok("hosted app registers its scoped worker on the first visit", registration.scope === scope);
        const manifestLink = doc().querySelector('link[rel="manifest"]');
        const manifest = await (await app().fetch(manifestLink.href)).json();
        ok("manifest installs the standalone subpath app",
            manifest.display === "standalone" && new URL(manifest.start_url, manifestLink.href).href === scope
            && new URL(manifest.scope, manifestLink.href).href === scope);
        const iconSizes = await Promise.all(manifest.icons.filter(icon => icon.type === "image/png").map(icon =>
            new Promise(resolve => {
                const image = new (app().Image)();
                image.onload = () => resolve(image.naturalWidth === image.naturalHeight ? image.naturalWidth : 0);
                image.onerror = () => resolve(0);
                image.src = new URL(icon.src, manifestLink.href);
            })));
        ok("manifest has real 192 and 512 pixel install icons", iconSizes.includes(192) && iconSizes.includes(512));

        const names = await caches.keys();
        const original = names.find(name => name.startsWith(prefix));
        ok("the app's cache is versioned", !!original);
        const unrelated = "video-teleprompter:" + location.origin + "/sibling/:old";
        await caches.open(unrelated);
        const cache = await caches.open(original);
        const other = await asset("not-in-shell.txt");
        ok("non-shell requests are not cached", other.ok && !(await cache.match(scope + "not-in-shell.txt")));
        const range = await app().fetch(scope + "assets/media/demo.mp4", { headers: { Range: "bytes=0-15" } });
        ok("video ranges bypass the app cache", range.status === 206 && !(await cache.match(scope + "assets/media/demo.mp4")));

        await state(true);
        await open("/app/index.html?offline=1");
        await until(() => !!get("speech"), "offline app loads");
        ok("offline reload shows the real teleprompter", doc().title === "Jm Teleprompter" && !!get("play-button"));
        const files = ["assets/css/teleprompter.css", "assets/js/teleprompter.js", "assets/js/popout.js", "assets/js/i18n.js", "assets/js/recorder.js", "assets/js/overlay.js", "assets/js/share.js", "assets/js/extras.js", "assets/js/effects.js",
            "assets/css/fonts/atkinson-hyperlegible-400.woff2", "assets/css/fonts/atkinson-hyperlegible-700.woff2",
            "manifest.webmanifest", "assets/icons/icon.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/media/demo-poster.jpg", "data/script.json"];
        const assets = await Promise.all(files.map(async file => {
            const response = await asset(file);
            return response.ok && (await response.arrayBuffer()).byteLength > 0;
        }));
        ok("all core assets, both fonts, icons, poster and public script work offline", assets.every(Boolean));
        const fonts = await Promise.all([400, 700].map(weight => doc().fonts.load(weight + ' 20px "Atkinson Hyperlegible"')));
        ok("both offline font weights really load", fonts.every(faces => faces.length > 0 && faces.every(face => face.status === "loaded")));
        doc().querySelector('[data-action="sample"]').click();
        const text = get("speech").textContent;
        doc().querySelector('[data-action="mirror"]').click();
        ok("offline sample and mirror controls work", text.trim().length > 0 && doc().body.classList.contains("mirror"));

        await state(false, true);
        await (await app().navigator.serviceWorker.ready).update();
        await until(async () => {
            const keys = await caches.keys();
            return !keys.includes(original) && keys.some(key => key.startsWith(prefix) && key !== original);
        }, "new version replaces old scoped cache");
        ok("new release deletes only its old app cache", (await caches.keys()).includes(unrelated));
        await state(true, true);
        await open("/app/?updated=1");
        await until(() => !!get("speech"), "updated offline app loads");
        ok("updated release opens offline, not the old cached HTML", doc().title === "Updated Teleprompter");
    } catch (error) {
        ok("hosted app: " + error.message, false);
    }
    console.log("DONE");
})();
