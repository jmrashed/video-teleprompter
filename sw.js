// Precache the small app shell as a single version. Bump this when a release changes
// any of these files (see CONTRIBUTING.md). The scope keeps sibling apps' caches separate.
const VERSION = "6";
const PREFIX = "video-teleprompter:" + self.registration.scope + ":";
const CACHE = PREFIX + VERSION;
const BASE = new URL(self.registration.scope);
const FILES = ["./", "index.html", "css/teleprompter.css",
    "css/fonts/atkinson-hyperlegible-400.woff2", "css/fonts/atkinson-hyperlegible-700.woff2",
    "css/fonts/noto-sans-bengali.woff2",
    "js/i18n.js", "js/teleprompter.js", "js/recorder.js", "js/overlay.js", "js/share.js", "js/extras.js",
    "data/script.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
    "docs/demo-poster.jpg"];
const ASSETS = new Set(FILES.map(file => new URL(file, BASE).href));
const INDEX = new URL("index.html", BASE).href;
const SCRIPT = new URL("data/script.json", BASE).href;

addEventListener("install", event => {
    event.waitUntil(caches.open(CACHE).then(cache =>
        cache.addAll(FILES.map(file => new Request(new URL(file, BASE), { cache: "reload" })))
    ).then(() => self.skipWaiting()));
});

addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(PREFIX) && key !== CACHE)
        .map(key => caches.delete(key))
    )).then(() => self.clients.claim()));
});

addEventListener("fetch", event => {
    const { request } = event;
    const url = new URL(request.url);
    // Only the app's public shell is cached. Never intercept external links, uploads,
    // arbitrary same-origin URLs or the large demo/recording video range requests.
    if (request.method !== "GET" || url.origin !== BASE.origin || request.headers.has("range")) return;
    if (request.mode === "navigate" &&
        (url.pathname === BASE.pathname || url.pathname === new URL(INDEX).pathname)) {
        event.respondWith(caches.open(CACHE).then(async cache =>
            await cache.match(INDEX) || fetch(request)));
    } else if (url.href === SCRIPT) {
        // A site owner can edit the default script without publishing a new app version.
        // Keep the latest successful public configuration for a disconnected visit.
        event.respondWith(caches.open(CACHE).then(async cache => {
            try {
                const response = await fetch(request);
                if (response.ok && response.type === "basic") {
                    await cache.put(request, response.clone()).catch(() => {});
                }
                return response;
            } catch {
                return await cache.match(request) || Response.error();
            }
        }));
    } else if (ASSETS.has(url.href)) {
        event.respondWith(caches.open(CACHE).then(async cache =>
            await cache.match(request) || fetch(request)));
    }
});
