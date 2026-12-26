// Camera preview behind the script, and video recording. Uses teleprompter.js.
const preview = $("preview"), cameraButton = $("camera-button"), recordButton = $("record-button"), saveLink = $("save-video");
let camera = null;          // the live MediaStream
let recorder = null;
let waiting = false;        // Record was pressed, the countdown is still running
let recordTimer, screenLock;

async function cameraOn() {
    cameraButton.disabled = true; // no second request while the browser is asking
    const video = { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } };
    let silent = false;
    try {
        try {
            camera = await navigator.mediaDevices.getUserMedia({ video, audio: true });
        } catch (error) {
            if (error.name !== "NotFoundError") throw error;
            camera = await navigator.mediaDevices.getUserMedia({ video, audio: false });
            silent = true;
        }
        preview.srcObject = camera;
        // unplugged, permission withdrawn or taken by a phone call: save and switch off
        camera.getTracks().forEach(track => track.onended = cameraOff);
        document.body.classList.add("filming");
        cameraButton.textContent = "Camera off";
        recordButton.hidden = false;
        if (silent) toast("No microphone found — video will have no sound");
    } catch (error) {
        toast(error.name === "NotAllowedError"
            ? "Allow the camera and microphone in your browser, then try again"
            : `Could not start the camera: ${error.message}`);
    }
    cameraButton.disabled = false;
}

function cameraOff() {
    stopRecording(); // the video so far is saved, not thrown away
    camera?.getTracks().forEach(track => track.stop());
    camera = preview.srcObject = null;
    document.body.classList.remove("filming");
    cameraButton.textContent = "Camera";
    recordButton.hidden = true;
}

// shortcut: the video is held in memory until you stop; write it to disk in pieces if long takes crash phones
function beginRecording() {
    waiting = false;
    const type = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
    const parts = [];
    let seconds = 0;
    try {
        recorder = new MediaRecorder(camera, type ? { mimeType: type } : {});
        recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
        recorder.onstop = () => save(new Blob(parts, { type: recorder?.mimeType || parts[0]?.type || type }));
        recorder.start(1000);
    } catch (error) {
        recorder = null;
        recordButton.textContent = "● Record";
        return toast(`Could not record: ${error.message}`);
    }
    recordButton.textContent = "■ Stop";
    const show = () => $("recording").textContent = `● ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    show();
    recordTimer = setInterval(() => { seconds++; show(); }, 1000);
    navigator.wakeLock?.request("screen")
        .then(lock => recorder ? screenLock = lock : lock.release()) // stopped before the lock arrived
        .catch(() => {});
}

function stopRecording() {
    waiting = false;
    recordButton.textContent = "● Record";
    if (recorder && recorder.state !== "inactive") recorder.stop();
}

function recordingTimestamp(date) {
    const pad = n => String(n).padStart(2, "0");
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return `${day}T${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

function save(video) {
    clearInterval(recordTimer);
    $("recording").textContent = "";
    screenLock?.release().catch(() => {});
    screenLock = recorder = null;
    recordButton.textContent = "● Record";
    if (!video.size) return toast("Nothing was recorded");

    URL.revokeObjectURL(saveLink.href);
    saveLink.href = URL.createObjectURL(video);
    saveLink.download = `teleprompter-${recordingTimestamp(new Date())}.${video.type.includes("mp4") ? "mp4" : "webm"}`;
    saveLink.hidden = false; // stays, in case the automatic download is blocked
    saveLink.click();
    toast("Video saved to your downloads");
}

// Record: countdown from the top, then film and scroll together.
function record() {
    if (recorder) { pause(); stopRecording(); return; }
    if (waiting) { pause(); return; }
    if (!ready) return toast("Add your script first");
    if (playing) return beginRecording();
    waiting = true;
    recordButton.textContent = "Cancel";
    if (!countTimer) start();
}

addEventListener("scrollstart", () => { if (waiting) beginRecording(); });
addEventListener("scrollstop", () => {
    if (!waiting) return; // pausing the text does not stop the video
    waiting = false;
    recordButton.textContent = "● Record";
});
addEventListener("beforeunload", e => { if (recorder) e.preventDefault(); });

cameraButton.addEventListener("click", () => camera ? cameraOff() : cameraOn());
recordButton.addEventListener("click", record);
cameraButton.hidden = !(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
