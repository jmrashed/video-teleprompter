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

// Formats worth offering, best first. The list shows only those this browser can record.
const FORMATS = {
    video: [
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
    cameraButton.disabled = micButton.disabled = true; // no second request while the browser is asking
    try {
        turnOff();
        stream = await navigator.mediaDevices.getUserMedia(constraints);
    } finally {
        cameraButton.disabled = micButton.disabled = false;
    }
    // unplugged, permission withdrawn or taken by a phone call: save and switch off
    stream.getTracks().forEach(track => track.onended = turnOff);
    listFormats(constraints.video ? "video" : "audio");
    recordButton.hidden = false;
    startMeter();
}

async function cameraOn() {
    const video = { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } };
    let silent = false;
    try {
        try {
            await turnOn({ video, audio: true });
        } catch (error) {
            if (error.name !== "NotFoundError") throw error;
            await turnOn({ video, audio: false });
            silent = true;
        }
        preview.srcObject = stream;
        // the framing guide must sit on the camera picture, whatever its shape
        preview.onresize = () => $("frame").style.setProperty("--video", preview.videoWidth / preview.videoHeight || 16 / 9);
        document.body.classList.add("filming");
        setButton(cameraButton, "camera-off", "Camera off");
        cameraButton.classList.add("on");
        showOverlayTools();
        if (silent) toast("No microphone found — video will have no sound");
    } catch (error) {
        toast(error.name === "NotAllowedError"
            ? "Allow the camera and microphone in your browser, then try again"
            : `Could not start the camera: ${error.message}`);
    }
}

async function micOn() {
    try {
        await turnOn({ audio: true });
        setButton(micButton, "mic-off", "Microphone off");
        micButton.classList.add("on");
    } catch (error) {
        toast(error.name === "NotAllowedError" ? "Allow the microphone in your browser, then try again"
            : error.name === "NotFoundError" ? "No microphone found"
            : `Could not start the microphone: ${error.message}`);
    }
}

function turnOff() {
    stopRecording(); // the recording so far is kept, not thrown away
    stopMeter();
    stream?.getTracks().forEach(track => track.stop());
    stream = preview.srcObject = null;
    document.body.classList.remove("filming");
    setButton(cameraButton, "camera", "Camera");
    setButton(micButton, "mic", "Microphone");
    cameraButton.classList.remove("on");
    micButton.classList.remove("on");
    recordButton.hidden = true;
    showOverlayTools();
}

const filming = () => !!stream?.getVideoTracks().length;

// shortcut: the recording is held in memory until you stop; write it to disk in pieces if long takes crash phones
function beginRecording() {
    waiting = false;
    const type = formatSelect.value;
    const parts = [];
    let seconds = 0;
    try {
        recorder = new MediaRecorder(composeStream(stream), type ? { mimeType: type } : {});
        recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        recorder.onstop = () => save(new Blob(parts, { type: recorder?.mimeType || parts[0]?.type || type }));
        recorder.start(1000);
    } catch (error) {
        recorder = null;
        stopCompose();
        setButton(recordButton, "record", "Record");
        return toast(`Could not record: ${error.message}`);
    }
    formatSelect.disabled = true;
    setButton(recordButton, "stop", "Stop");
    const show = () => $("recording").textContent = `● ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    show();
    recordTimer = setInterval(() => { seconds++; show(); }, 1000);
    navigator.wakeLock?.request("screen")
        .then(lock => recorder ? screenLock = lock : lock.release()) // stopped before the lock arrived
        .catch(() => {});
}

function stopRecording() {
    waiting = false;
    setButton(recordButton, "record", "Record");
    if (recorder && recorder.state !== "inactive") recorder.stop();
}

function recordingTimestamp(date) {
    const pad = n => String(n).padStart(2, "0");
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return `${day}T${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

function save(recording) {
    clearInterval(recordTimer);
    $("recording").textContent = "";
    screenLock?.release().catch(() => {});
    screenLock = recorder = null;
    stopCompose();
    setButton(recordButton, "record", "Record");
    formatSelect.disabled = false;
    if (!recording.size) return toast("Nothing was recorded");

    const kind = recording.type.startsWith("audio/") ? "audio" : "video";
    URL.revokeObjectURL(saveLink.href);
    saveLink.href = URL.createObjectURL(recording);
    saveLink.download = `teleprompter-${recordingTimestamp(new Date())}.${extensionFor(recording.type)}`;
    saveLink.textContent = `Save ${kind}`;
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
    if (recorder) { pause(); stopRecording(); return; }
    if (waiting) { pause(); return; }
    if (unsaved) return review(); // a new take would replace one you have not kept
    if (!ready) return toast("Add your script first");
    if (playing) return beginRecording();
    waiting = true;
    setButton(recordButton, "cancel", "Cancel");
    if (!countTimer) start();
}

addEventListener("scrollstart", () => { if (waiting) beginRecording(); });
addEventListener("scrollstop", () => {
    if (!waiting) return; // pausing the text does not stop the recording
    waiting = false;
    setButton(recordButton, "record", "Record");
});
addEventListener("beforeunload", e => { if (recorder || unsaved) e.preventDefault(); });

cameraButton.addEventListener("click", () => filming() ? turnOff() : cameraOn());
micButton.addEventListener("click", () => stream && !filming() ? turnOff() : micOn());
recordButton.addEventListener("click", record);
saveLink.addEventListener("click", () => unsaved = false);
$("take-save").addEventListener("click", saveTake);
$("take-again").addEventListener("click", () => { deleteTake(); record(); });
takeDialog.addEventListener("close", () => takeVideo.pause());
cameraButton.hidden = micButton.hidden = !(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
