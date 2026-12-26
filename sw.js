// Lets the installed app open without a connection. The network comes first, so updates arrive at once.
const CACHE = "teleprompter";
const FILES = ["./", "index.html", "css/teleprompter.css", "js/teleprompter.js", "js/recorder.js", "js/overlay.js",
    "js/share.js", "js/extras.js", "manifest.webmanifest", "icon.svg"];

addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
addEventListener("fetch", e => {
    const { request } = e;
    // videos are large and fetched in pieces, so they are left to the browser
    if (request.method !== "GET" || new URL(request.url).origin !== location.origin || request.headers.has("range")) return;
    e.respondWith(fetch(request).then(response => {
        if (response.status === 200) {
            const copy = response.clone();
            e.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
        }
        return response;
    }).catch(async () => await caches.match(request, { ignoreSearch: true }) || Response.error()));
});
