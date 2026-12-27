# Screen share with a floating teleprompter: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A speaker can read the script from a small always-on-top window while presenting another tab or app, and can record that screen with their voice.

**Architecture:** A new `Popout` class shows a second copy of the script in a Document Picture-in-Picture window and follows the main page's progress (`place`, 0 to 1), so reading time is the same in both. Screen capture is a third source in `recorder.js`, next to camera and microphone.

**Tech Stack:** Plain HTML, CSS and JavaScript. Document Picture-in-Picture API, `getDisplayMedia`, `MediaRecorder`.

**Spec:** the "Design" section below.

## Design

| Phase | What the user gets | Pull request |
|---|---|---|
| 1 | **Floating prompter.** A button opens the script in a window that stays on top. Works with Zoom, Meet, OBS or any other screen sharing, with no recording in this app. | `feat/floating-prompter` |
| 2 | **Screen recording.** "Share screen" picks a tab, window or screen; Record saves it with the microphone. | `feat/screen-recording` |

Decided for the first version:
- The pop-up has Play/Pause, Restart, slower, faster, smaller and bigger. The same keys as the main page work in it.
- Screen recordings carry the microphone only. No tab or system sound.
- No subtitles, logo or camera picture-in-picture on a screen recording.
- Desktop Chrome and Edge only for the pop-up. Elsewhere the button is hidden.

Cannot be done by a web page: if the user shares the **entire screen**, the pop-up appears in the video. The app says so when that is chosen.

Later, not in this plan: camera bubble over the screen, tab sound, subtitles on screen recordings.

## Global Constraints

- No frameworks, no build step, no dependencies. `index.html` must still work by double-click.
- Classic `<script>` files only, no ES modules.
- **Do not change `VERSION` in `sw.js` unless the user asks.** New files are still added to `FILES`. The "Cache version" check will fail on these pull requests; ask the user before merging.
- Every new visible string goes in `assets/js/i18n.js` with a `pt-BR` translation.
- Each `feat` commit carries a changelog entry (`python scripts/changelog.py add "..."`) and an `Assisted-by:` trailer.
- `python tests/run_tests.py` must print `PASS` on every line. The browser run has a 90 second limit.

## Review Focus

1. The pop-up is closed with its own X while text is scrolling: scrolling pauses, and Play works again in the main tab.
2. The user presses "Stop sharing" in the browser's bar during a take: the take is kept and opens for review.
3. The user cancels the screen picker: nothing changes, and a camera that was on stays on.
4. Microphone permission is refused after a screen was picked: screen capture is stopped and a message says why.
5. A new script is loaded while the pop-up is open: the pop-up shows the new text from the top.

---

### Task 0: Spike (throwaway, about one test page)

Answer these before writing app code. Keep the page outside the repo.

- [ ] In Chrome and Edge, from `file://` and from `http://localhost`: is `documentPictureInPicture.requestWindow` available, and does a click open a window?
- [ ] Minimise the main tab: does `requestAnimationFrame` of the pop-up window keep firing smoothly?
- [ ] Share a tab, a window and the whole screen: in which recordings is the pop-up visible?

**Result (2026-12-27, Windows 11):** the first two are answered. In Chrome and Edge, from `file://` and localhost, the window opened, and it kept about 60 frames a second after the main window was minimised. The screen share question still needs a person to check.

Expected: yes on localhost; `file://` unknown. If `file://` fails, the button stays hidden there and the README says so. If the pop-up's frames stall, stop and revisit the design.

### Task 1: The pop-up window shows and follows the script

**Files:**
- Create: `assets/js/popout.js`
- Modify: `index.html` (button `#popout-button`, symbol `#i-popout`, script tag after `teleprompter.js`), `assets/css/teleprompter.css` (`.popout` rules), `assets/js/teleprompter.js` (end of `render()`), `assets/js/i18n.js`, `sw.js` (`FILES` only), `tests/pwa-tests.js` (file list)
- Test: `tests/tests.js`

**Interfaces:**
- Consumes: globals `speech`, `place`, `fontSize`, `playing`.
- Produces: `const popout = new Popout()` with `window` (Window or `null`), `open(): Promise<void>`, `close()`, `update()`, and `requestWindow(): Promise<Window>` (overridable in tests).

- [ ] **Step 1: Write the failing test.** Set `popout.requestWindow` to return an iframe's `contentWindow`, load `long`, `await popout.open()`, then assert:
  - "the pop-up shows the script": its `.popout-speech` text equals `speech.textContent`.
  - "the pop-up follows the scroll": after `moveBy(-(startPos() - endPos()) / 2)`, its offset is half of its own scroll length, within 2px.
  - "a new script replaces the pop-up text": after `useText("New words")`.
  - "no button where the browser cannot float a window": `#popout-button.hidden === !("documentPictureInPicture" in window)`.
- [ ] **Step 2: Run** `python tests/run_tests.py`. Expected: the file run stops at `popout is not defined`.
- [ ] **Step 3: Implement `Popout`.** `requestWindow` asks for 480 by 320. `open()` links `teleprompter.css` by absolute URL into the new document. `update()` writes text only when it changed, then sets `translateY` from `place` and the pop-up's own height. `render()` calls `popout.update()`; guard with `typeof popout !== "undefined"` because `render` runs before this script loads.
- [ ] **Step 4: Run** the tests. Expected: all `PASS`.
- [ ] **Step 5: Commit** `feat(teleprompter): show the script in a floating window`

### Task 2: Keep scrolling while the tab is hidden, and control it from the pop-up

**Files:**
- Modify: `assets/js/teleprompter.js` (`animate`, `run`, `pause`, the `visibilitychange` and `keydown` listeners), `assets/js/popout.js`
- Test: `tests/tests.js`

**Interfaces:**
- Produces: `const frameHost = () => popout.window || window` used for `requestAnimationFrame` and `cancelAnimationFrame`; `keyActions` moved out of the `keydown` handler to module level, used by both windows.

- [ ] **Step 1: Write the failing tests.** With the fake pop-up open and `document.hidden` stubbed `true`:
  - "a hidden tab keeps scrolling while the pop-up is open"
  - "a hidden tab still pauses without the pop-up"
  - "Space in the pop-up pauses"
  - "closing the pop-up pauses" (dispatch `pagehide` on it), then `popout.window === null` and `start()` scrolls again.
- [ ] **Step 2: Run** the tests. Expected: the four new lines `FAIL`.
- [ ] **Step 3: Implement.** In `animate`, take the time from `performance.now()` and ignore the frame argument: the pop-up window has its own clock, and mixing the two makes the text jump. Pause on hidden only when `popout.window` is null. On `pagehide`, pause **before** clearing `window`. Add the six buttons to the pop-up, calling the existing functions.
- [ ] **Step 4: Run** the tests. Expected: all `PASS`.
- [ ] **Step 5: Commit** `feat(teleprompter): keep the floating script running behind other tabs`

Then try it by hand in Chrome with a real meeting tab, add a README paragraph with the browser limits and the entire-screen warning, and open the Phase 1 pull request.

### Task 3: Share a screen as the recording source

**Files:**
- Modify: `index.html` (button `#screen-button`, symbols `#i-screen`, `#i-screen-off`), `assets/js/recorder.js`, `assets/js/overlay.js` (`composeStream`, `showTools`), `assets/css/teleprompter.css`, `assets/js/i18n.js`
- Test: `tests/tests.js`

**Interfaces:**
- Produces: `screenOn(): Promise<void>`; `const sharing = () => document.body.classList.contains("sharing")`.

- [ ] **Step 1: Write the failing tests.** Stub `navigator.mediaDevices.getDisplayMedia` to return `canvas.captureStream()`:
  - "Share screen gives one screen picture and one microphone track"
  - "the shared screen is not mirrored" (computed `transform` of `#preview` is `none`)
  - "no subtitle, logo or device buttons while sharing"
  - "cancelling the picker leaves the camera on" (stub rejects with `NotAllowedError` while the camera runs)
  - "a refused microphone stops the screen capture" (the canvas track's `readyState` is `"ended"`)
- [ ] **Step 2: Run** the tests. Expected: the file run stops at `screenOn is not defined`.
- [ ] **Step 3: Implement.** Call `getDisplayMedia({ video: true, audio: false })` **first**, while the click still counts as a user action, and only then call `turnOff()`. Get the microphone with `mediaConstraints(false, devicePrefs)` and build one `MediaStream` from both. Reuse `listFormats("video")`, `startMeter()` and the existing `onended` handler. `turnOff()` removes `sharing`. `composeStream` returns the source unchanged when `sharing()`. Hide the button when `getDisplayMedia` is missing. If `displaySurface` is `"monitor"`, show "The floating script will be in the video when you share the entire screen."
- [ ] **Step 4: Run** the tests. Expected: all `PASS`.
- [ ] **Step 5: Commit** `feat(recorder): share a screen as the recording source`

### Task 4: Record the screen while reading from the pop-up

**Files:**
- Modify: `assets/js/recorder.js`, `README.md`
- Test: `tests/tests.js`

- [ ] **Step 1: Write the failing tests.**
  - "a screen take is saved with sound": record, stop, `saveLink.download` ends in `.mp4` or `.webm`.
  - "ending the share keeps the take": dispatch `ended` on the screen track mid-take; `$("take").open` is true.
  - "Record opens the floating script for a screen take": with the fake `requestWindow`, pressing Record while `sharing()` leaves `popout.window` set.
- [ ] **Step 2: Run** the tests. Expected: the third line `FAIL`.
- [ ] **Step 3: Implement.** In `record()`, when `sharing()` and no pop-up is open, call `popout.open()` before the countdown; if it rejects, record anyway.
- [ ] **Step 4: Run** the tests. Expected: all `PASS`.
- [ ] **Step 5: Commit** `feat(recorder): open the floating script when recording a screen`

Then record one real take each of a tab, a window and the whole screen, check voice and picture, add the README steps, and open the Phase 2 pull request.
