// The other top buttons: phone QR code, demo video and installing as an app. Uses teleprompter.js.
const installButton = $("install-button"), demoVideo = $("demo-video");
let installPrompt = null;

// your own time and date, written the way your device writes them
function showClock(now = new Date()) {
    $("clock-time").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    $("clock-date").textContent = now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    $("clock").dateTime = now.toISOString();
}
showClock();
setInterval(showClock, 1000);

for (const name of ["phone", "demo"]) {
    $(name + "-button").addEventListener("click", () => { pause(); $(name).showModal(); });
}
$("demo").addEventListener("close", () => demoVideo.pause());

// the browser offers this only on the hosted page, and only if the app is not installed yet
addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    installPrompt = e;
    installButton.hidden = false;
});
addEventListener("appinstalled", () => installButton.hidden = true);
installButton.addEventListener("click", () => {
    installButton.hidden = true; // a prompt can be used once
    installPrompt?.prompt();
});

// a file opened by double-click cannot be installed, and asking would only log errors
if (/^https?:$/.test(location.protocol)) {
    document.head.append(Object.assign(document.createElement("link"), { rel: "manifest", href: "manifest.webmanifest" }));
    navigator.serviceWorker?.register("sw.js", { updateViaCache: "none" }).catch(() => {}); // the page works without it
}
