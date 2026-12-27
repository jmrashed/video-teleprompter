// Camera preview behind the script, and video or voice-only recording. Uses teleprompter.js.
const preview = $("preview"), cameraButton = $("camera-button"), micButton = $("mic-button"),
    recordButton = $("record-button"), formatSelect = $("format"), saveLink = $("save-video");
let stream = null;          // the live camera or microphone MediaStream
let recorder = null;
let waiting = false;        // Record was pressed, the countdown is still running
let recordTimer, screenLock;
let unsaved = false;        // there is a take that has not been saved or deleted
let audioContext = null, levelTimer;
const takeDialog = $("take"), takeVideo = $("take-video"), micLevel = $("mic-level");

// a small bar that moves with your voice, so a dead microphone shows before the take
function startMeter() {
    if (!stream.getAudioTracks().length || !window.AudioContext) return;
    audioContext = new AudioContext();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    audioContext.createMediaStreamSource(stream).connect(analyser); // not to the speakers: no echo
    audioContext.resume().catch(() => {});
    const samples = new Float32Array(analyser.fftSize);
    micLevel.hidden = false;
    levelTimer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const loudness = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
        const level = Math.min(1, loudness * 5);
        micLevel.firstElementChild.style.transform = `scaleY(${level})`;
        micLevel.setAttribute("aria-valuenow", Math.round(level * 100));
    }, 100);
}

function stopMeter() {
    clearInterval(levelTimer);
    audioContext?.close().catch(() => {});
    audioContext = null;
    micLevel.hidden = true;
}
const devicesButton = $("devices-button"), devicesDialog = $("devices"),
    cameraDevice = $("camera-device"), micDevice = $("mic-device");
let opening = false;
let devicePrefs = loadDevicePrefs();

function loadDevicePrefs() {
    try {
        const saved = JSON.parse(localStorage.getItem("teleprompter-devices")) || {};
        return { video: typeof saved.video === "string" ? saved.video : "",
            audio: typeof saved.audio === "string" ? saved.audio : "" };
    } catch { return { video: "", audio: "" }; }
}

function saveDevicePrefs(prefs) {
    devicePrefs = prefs;
    try { localStorage.setItem("teleprompter-devices", JSON.stringify(prefs)); } catch {}
}

// Chrome lists "default" and sometimes "communications" as microphone
// aliases in addition to the physical inputs. They are not extra hardware.
function physicalDevices(devices, kind) {
    const ids = new Set();
    return devices.filter(d => d.kind === kind && d.deviceId
        && !["default", "communications"].includes(d.deviceId)
        && !ids.has(d.deviceId) && ids.add(d.deviceId));
}

async function currentDevices() {
    try { return await navigator.mediaDevices.enumerateDevices(); } catch { return []; }
}

function syncDeviceControls() {
    devicesButton.disabled = cameraDevice.disabled = micDevice.disabled = opening || waiting || !!recorder;
}

function hideDevices(keepDialog = false) {
    devicesButton.hidden = $("camera-choice").hidden = $("mic-choice").hidden = true;
    if (!keepDialog && devicesDialog.open) devicesDialog.close();
}

async function refreshDevices() {
    const active = stream;
    if (!active || sharing()) return hideDevices(); // a shared screen has no device to choose
    const listed = await currentDevices();
    if (active !== stream) return;
    for (const [kind, select, row, track] of [
        ["videoinput", cameraDevice, $("camera-choice"), active.getVideoTracks()[0]],
        ["audioinput", micDevice, $("mic-choice"), active.getAudioTracks()[0]]
    ]) {
        const devices = physicalDevices(listed, kind);
        row.hidden = !track || devices.length < 2;
        select.replaceChildren(new Option(t("Default"), ""), ...devices.map((d, i) =>
            new Option(d.label || `${t(kind === "videoinput" ? "Camera" : "Microphone")} ${i + 1}`, d.deviceId)));
        const settings = track?.getSettings?.() || {};
        // A default alias can identify its physical input by group instead.
        select.value = devices.find(d => d.deviceId === settings.deviceId)?.deviceId
            || devices.find(d => settings.groupId && d.groupId === settings.groupId)?.deviceId || "";
    }
    devicesButton.hidden = $("camera-choice").hidden && $("mic-choice").hidden;
    if (devicesButton.hidden && devicesDialog.open) devicesDialog.close();
    syncDeviceControls();
}

function mediaConstraints(video, prefs, silent = false) {
    const picture = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    return {
        video: video && { ...picture, ...(prefs.video ? { deviceId: { exact: prefs.video } } : { facingMode: "user" }) },
        audio: !silent && (prefs.audio ? { deviceId: { exact: prefs.audio } } : true)
    };
}

const missingDevice = error => ["NotFoundError", "OverconstrainedError"].includes(error.name);

// Try the remembered device exactly, but fall back if it is gone. Keep the
// other input's choice when enumeration can tell which device disappeared.
// Returns true if it had to open the camera without sound.
async function openPreferred(video, preferences) {
    const prefs = { ...preferences };
    let error;
    const requested = () => (video && prefs.video) || prefs.audio;
    const attempt = async (silent = false) => {
        try {
            await turnOn(mediaConstraints(video, prefs, silent));
            saveDevicePrefs(prefs);
            return true;
        } catch (failure) {
            if (!missingDevice(failure)) throw failure;
            error = failure;
            return false;
        }
    };
    if (await attempt()) return false;
    if (requested()) {
        const listed = await currentDevices();
        let removed = false;
        for (const [key, kind] of [["video", "videoinput"], ["audio", "audioinput"]]) {
            if (key === "video" && !video) continue;
            if (prefs[key] && !physicalDevices(listed, kind).some(d => d.deviceId === prefs[key])) {
                prefs[key] = "";
                removed = true;
            }
        }
        if (removed && await attempt()) return false;
        // The list can change again before acquisition, or a remembered id
        // can be inaccessible even if enumeration still reports it.
        if (requested()) {
            if (video) prefs.video = "";
            prefs.audio = "";
            if (await attempt()) return false;
        }
    }
    // If the microphone is absent, keep the silent-video fallback and try
    // the remembered camera on its own before giving up on that camera.
    if (video) {
        prefs.audio = "";
        prefs.video = preferences.video;
        if (await attempt(true)) return true;
        if (prefs.video) {
            prefs.video = "";
            if (await attempt(true)) return true;
        }
    }
    throw error;
}

async function changeDevice(key, select) {
    if (!stream || opening || waiting || recorder) return;
    const prefs = { ...devicePrefs, [key]: select.value };
    await (filming() ? cameraOn(prefs) : micOn(prefs));
}


// Formats worth offering, best first. The list shows only those this browser can record.
const FORMATS = {
    video: [
        // avc3 first: an avc1 file freezes when the picture changes size (a resized shared tab, a turned phone)
        { type: "video/mp4;codecs=avc3,mp4a.40.2", label: "MP4" },
        { type: "video/mp4;codecs=avc1,mp4a.40.2", label: "MP4" },
        { type: "video/mp4", label: "MP4" },
        { type: "video/webm;codecs=vp9,opus", label: "WebM" },
        { type: "video/webm", label: "WebM" },
    ],
    audio: [
        { type: "audio/mp4;codecs=mp4a.40.2", label: "M4A" },
        { type: "audio/mp4", label: "M4A" },
        { type: "audio/webm;codecs=opus", label: "WebM" },
        { type: "audio/ogg;codecs=opus", label: "OGG" },
    ],
};

function extensionFor(type) {
    return { "video/mp4": "mp4", "audio/mp4": "m4a", "audio/ogg": "ogg" }[type.split(";")[0]] || "webm";
}

function listFormats(kind) {
    const offered = new Set();
    formatSelect.replaceChildren(...FORMATS[kind]
        .filter(f => MediaRecorder.isTypeSupported(f.type) && !offered.has(f.label) && offered.add(f.label))
        .map(f => new Option(f.label, f.type)));
    formatSelect.hidden = formatSelect.options.length < 2;
}

async function turnOn(constraints) {
    turnOff(true);
    stream = await navigator.mediaDevices.getUserMedia(constraints);
    // unplugged, permission withdrawn or taken by a phone call: save and switch off
    stream.getTracks().forEach(track => track.onended = () => turnOff());
    listFormats(constraints.video ? "video" : "audio");
    recordButton.hidden = false;
    startMeter();
}

function setOpening(value) {
    opening = value;
    cameraButton.disabled = micButton.disabled = recordButton.disabled = screenButton.disabled = value;
    syncDeviceControls();
}

async function cameraOn(prefs = devicePrefs) {
    if (opening) return;
    setOpening(true);
    try {
        const silent = await openPreferred(true, prefs);
        preview.srcObject = stream;
        // the framing guide must sit on the camera picture, whatever its shape
        preview.onresize = () => $("frame").style.setProperty("--video", preview.videoWidth / preview.videoHeight || 16 / 9);
        document.body.classList.add("filming");
        setButton(cameraButton, "camera-off", "Camera off");
        cameraButton.classList.add("on");
        overlay.showTools();
        await refreshDevices();
        if (silent) toast("No microphone found — video will have no sound");
    } catch (error) {
        turnOff();
        toast(error.name === "NotAllowedError"
            ? "Allow the camera and microphone in your browser, then try again"
            : "Could not start the camera: {reason}", null, { reason: error.message });
    } finally { setOpening(false); }
}

async function micOn(prefs = devicePrefs) {
    if (opening) return;
    setOpening(true);
    try {
        await openPreferred(false, prefs);
        setButton(micButton, "mic-off", "Microphone off");
        micButton.classList.add("on");
        await refreshDevices();
    } catch (error) {
        turnOff();
        toast(error.name === "NotAllowedError" ? "Allow the microphone in your browser, then try again"
            : error.name === "NotFoundError" ? "No microphone found"
            : "Could not start the microphone: {reason}", null, { reason: error.message });
    } finally { setOpening(false); }
}

const screenButton = $("screen-button");
const sharing = () => document.body.classList.contains("sharing");

// Record a tab, window or screen, with your voice from the microphone.
async function screenOn() {
    if (opening) return;
    setOpening(true);
    let screen;
    const hadCamera = filming() && !sharing(); // it moves into the circle
    try {
        // asked first, while the click still counts as the user's own action
        screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        turnOff();
        const voice = await navigator.mediaDevices.getUserMedia(mediaConstraints(false, devicePrefs)).catch(error => {
            if (!missingDevice(error) || !devicePrefs.audio) throw error;
            return navigator.mediaDevices.getUserMedia(mediaConstraints(false, { audio: "" })); // the remembered one is gone
        });
        const [picture] = screen.getVideoTracks();
        if (picture.readyState === "ended") return voice.getTracks().forEach(track => track.stop());
        stream = new MediaStream([picture, ...voice.getAudioTracks()]);
        stream.getTracks().forEach(track => track.onended = () => turnOff()); // the browser's own Stop sharing
        listFormats("video");
        recordButton.hidden = false;
        startMeter();
        preview.srcObject = stream;
        preview.onresize = () => $("frame").style.setProperty("--video", preview.videoWidth / preview.videoHeight || 16 / 9);
        document.body.classList.add("filming", "sharing");
        setButton(screenButton, "screen-off", "Stop sharing");
        screenButton.classList.add("on");
        overlay.showTools();
        if (picture.getSettings().displaySurface === "monitor") {
            toast("The floating script will be in the video when you share the entire screen.");
        }
    } catch (error) {
        if (!screen) { // nothing was picked: leave things as they were
            if (error.name !== "NotAllowedError") toast("Could not share the screen: {reason}", null, { reason: error.message });
            return;
        }
        screen.getTracks().forEach(track => track.stop());
        turnOff();
        toast(error.name === "NotAllowedError" ? "Allow the microphone in your browser, then try again"
            : error.name === "NotFoundError" ? "No microphone found"
            : "Could not start the microphone: {reason}", null, { reason: error.message });
    } finally { setOpening(false); }
    if (hadCamera) await bubbleOn();
}

function turnOff(keepDeviceDialog = false) {
    stopRecording(); // the recording so far is kept, not thrown away
    stopMeter();
    stream?.getTracks().forEach(track => track.stop());
    stream = preview.srcObject = null;
    document.body.classList.remove("filming", "sharing");
    setButton(screenButton, "screen", "Share screen");
    screenButton.classList.remove("on");
    bubbleOff();
    setButton(cameraButton, "camera", "Camera");
    setButton(micButton, "mic", "Microphone");
    cameraButton.classList.remove("on");
    micButton.classList.remove("on");
    recordButton.hidden = true;
    overlay.showTools();
    hideDevices(keepDeviceDialog);
}

const filming = () => !!stream?.getVideoTracks().length;

// your face in a circle over the shared screen
const bubble = $("bubble");

function bubbleOff() {
    bubble.srcObject?.getTracks().forEach(track => track.stop());
    bubble.srcObject = null;
    setButton(cameraButton, "camera", "Camera");
    cameraButton.classList.remove("on");
    overlay.placeBubble();
}

async function bubbleOn() {
    // a stopped recorder that is still saving does not count: its take is already closed
    if (opening || waiting || (recorder && recorder.state !== "inactive") || !sharing()) return;
    setOpening(true);
    try {
        const camera = await navigator.mediaDevices.getUserMedia(mediaConstraints(true, devicePrefs, true)).catch(error => {
            if (!missingDevice(error) || !devicePrefs.video) throw error;
            return navigator.mediaDevices.getUserMedia(mediaConstraints(true, { video: "", audio: "" }, true)); // the remembered one is gone
        });
        if (!sharing()) return camera.getTracks().forEach(track => track.stop()); // the share ended meanwhile
        bubble.srcObject = camera;
        camera.getVideoTracks()[0].onended = bubbleOff;
        setButton(cameraButton, "camera-off", "Camera off");
        cameraButton.classList.add("on");
        overlay.placeBubble();
    } catch (error) {
        toast(error.name === "NotAllowedError"
            ? "Allow the camera and microphone in your browser, then try again"
            : "Could not start the camera: {reason}", null, { reason: error.message });
    } finally { setOpening(false); }
}

const CHUNK_DB = "teleprompter-recordings", CHUNK_STORE = "chunks";

function openChunkStore() {
    if (!window.indexedDB) return Promise.resolve(null);
    return new Promise(resolve => {
        try {
            const req = indexedDB.open(CHUNK_DB, 1);
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains(CHUNK_STORE)) {
                    req.result.createObjectStore(CHUNK_STORE, { keyPath: ["takeId", "seq"] });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
}

function putChunk(db, takeId, seq, data) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(CHUNK_STORE, "readwrite");
        tx.objectStore(CHUNK_STORE).put({ takeId, seq, data });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

function takeChunks(db, takeId) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(CHUNK_STORE, "readwrite");
        const store = tx.objectStore(CHUNK_STORE);
        const range = IDBKeyRange.bound([takeId, 0], [takeId, Infinity]);
        const getReq = store.getAll(range);
        store.delete(range);
        tx.oncomplete = () => resolve(getReq.result.map(item => item.data));
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

// Drop takes left behind by a closed or crashed tab. Take ids start with the time they began;
// the day's margin protects a take that is still being recorded in another tab.
async function dropOldChunks(now = Date.now()) {
    const db = await openChunkStore();
    if (!db) return;
    await new Promise(resolve => {
        const tx = db.transaction(CHUNK_STORE, "readwrite");
        tx.objectStore(CHUNK_STORE).delete(IDBKeyRange.upperBound([String(now - 24 * 60 * 60 * 1000)]));
        tx.oncomplete = tx.onabort = resolve;
    });
    db.close();
}

// The browser drops a wake lock whenever the tab is hidden, so this is asked again on return.
function holdScreen() {
    navigator.wakeLock?.request("screen")
        .then(lock => {
            if (!recorder) return lock.release(); // stopped before the lock arrived
            screenLock?.release().catch(() => {});
            screenLock = lock;
        })
        .catch(() => {});
}

// Store each chunk in IndexedDB as it arrives so long takes do not fill JS memory; fall back to memory if unavailable.
function beginRecording() {
    waiting = false;
    const type = formatSelect.value;
    const parts = [];
    const takeId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const dbReady = openChunkStore();
    let seq = 0, firstType = "", useMemory = false;
    let pending = Promise.resolve();
    let seconds = 0;

    const queueChunk = chunk => {
        if (!firstType && chunk.type) firstType = chunk.type;
        if (useMemory) { parts.push(chunk); return; }
        const id = seq++;
        pending = pending.then(async () => {
            const db = await dbReady;
            if (!db || useMemory) { useMemory = true; parts.push(chunk); return; }
            await putChunk(db, takeId, id, chunk);
        }).catch(() => {
            useMemory = true;
            parts.push(chunk);
        });
    };

    try {
        recorder = new MediaRecorder(overlay.composeStream(stream), type ? { mimeType: type } : {});
        const mimeType = recorder.mimeType || type;
        recorder.ondataavailable = e => { if (e.data.size) queueChunk(e.data); };
        recorder.onstop = async () => {
            await pending;
            const db = await dbReady;
            let saved = [], lost = false;
            if (db && seq > 0) {
                try { saved = await takeChunks(db, takeId); } catch { lost = true; }
                db.close();
            }
            const all = saved.concat(parts);
            save(new Blob(all, { type: mimeType || firstType || all[0]?.type || type }), lost);
        };
        recorder.start(1000);
    } catch (error) {
        dbReady.then(db => db?.close());
        recorder = null;
        overlay.stopCompose();
        syncDeviceControls();
        setButton(recordButton, "record", "Record");
        return toast("Could not record: {reason}", null, { reason: error.message });
    }
    formatSelect.disabled = true;
    cameraButton.disabled = sharing(); // the circle is decided for the whole take
    syncDeviceControls();
    setButton(recordButton, "stop", "Stop");
    const show = () => $("recording").textContent = `● ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    show();
    recordTimer = setInterval(() => { seconds++; show(); }, 1000);
    holdScreen();
}

function stopRecording() {
    waiting = false;
    syncDeviceControls();
    setButton(recordButton, "record", "Record");
    if (recorder && recorder.state !== "inactive") recorder.stop();
}

function recordingTimestamp(date) {
    const pad = n => String(n).padStart(2, "0");
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return `${day}T${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

// lost: part of the take could not be read back from browser storage
function save(recording, lost = false) {
    clearInterval(recordTimer);
    $("recording").textContent = "";
    screenLock?.release().catch(() => {});
    screenLock = recorder = null;
    overlay.stopCompose();
    syncDeviceControls();
    setButton(recordButton, "record", "Record");
    formatSelect.disabled = false;
    cameraButton.disabled = false;
    if (!recording.size) return toast(lost ? "The recording could not be read from browser storage" : "Nothing was recorded");
    $("take-warning").hidden = !lost; // in the dialog: a toast would sit behind it

    const kind = recording.type.startsWith("audio/") ? "audio" : "video";
    URL.revokeObjectURL(saveLink.href);
    saveLink.href = URL.createObjectURL(recording);
    saveLink.download = `teleprompter-${recordingTimestamp(new Date())}.${extensionFor(recording.type)}`;
    setText(saveLink, kind === "audio" ? "Save audio" : "Save video");
    saveLink.hidden = false; // stays in the toolbar until the take is deleted
    unsaved = true;
    takeVideo.src = saveLink.href;
    takeVideo.classList.toggle("sound-only", kind === "audio");
    review();
}

// watch the last take, then keep it or delete it
function review() {
    pause();
    $("take-again").hidden = !stream;
    if (!takeDialog.open) takeDialog.showModal();
}

function saveTake() {
    saveLink.click();
    unsaved = false;
    takeDialog.close();
    toast("Saved to your downloads");
}

function deleteTake() {
    URL.revokeObjectURL(saveLink.href);
    saveLink.removeAttribute("href");
    saveLink.hidden = true;
    takeVideo.removeAttribute("src");
    takeVideo.load();
    unsaved = false;
    takeDialog.close();
}

// Record: countdown from the top, then record and scroll together.
function record() {
    if (opening) return;
    if (recorder) { pause(); stopRecording(); return; }
    if (waiting) { pause(); return; }
    if (unsaved) return review(); // a new take would replace one you have not kept
    if (!ready) return toast("Add your script first");
    // you will be looking at what you share, so put the script on top of it
    if (sharing() && !popout.window && !popout.button.hidden) popout.open().catch(() => {});
    if (playing) return beginRecording();
    waiting = true;
    syncDeviceControls();
    setButton(recordButton, "cancel", "Cancel");
    if (!countTimer) start();
}

addEventListener("scrollstart", () => { if (waiting) beginRecording(); });
addEventListener("scrollstop", () => {
    if (!waiting) return; // pausing the text does not stop the recording
    waiting = false;
    syncDeviceControls();
    setButton(recordButton, "record", "Record");
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && recorder) holdScreen(); });
addEventListener("beforeunload", e => { if (recorder || unsaved) e.preventDefault(); });

cameraButton.addEventListener("click", () => {
    if (sharing()) return bubble.srcObject ? bubbleOff() : bubbleOn();
    return filming() ? turnOff() : cameraOn();
});
screenButton.addEventListener("click", () => sharing() ? turnOff() : screenOn());
micButton.addEventListener("click", () => stream && !filming() ? turnOff() : micOn());
recordButton.addEventListener("click", record);
saveLink.addEventListener("click", () => unsaved = false);
$("take-save").addEventListener("click", saveTake);
$("take-again").addEventListener("click", () => { deleteTake(); record(); });
takeDialog.addEventListener("close", () => takeVideo.pause());
devicesButton.addEventListener("click", () => {
    if (!devicesButton.disabled && !devicesButton.hidden) devicesDialog.showModal();
});
cameraDevice.addEventListener("change", () => changeDevice("video", cameraDevice));
micDevice.addEventListener("change", () => changeDevice("audio", micDevice));
cameraButton.hidden = micButton.hidden = !(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
// the device names in the list are built here, so they are rebuilt when the language changes
addEventListener("languagechange", () => { if (stream) refreshDevices(); });
screenButton.hidden = cameraButton.hidden || !navigator.mediaDevices?.getDisplayMedia;
dropOldChunks().catch(() => {});
