# Changelog

## Unreleased

- Choose among cameras and microphones after turning them on, with remembered choices and fallback to default inputs (#37)

- Bangla sample script (`data/script.bn.json`) and local Noto Sans Bengali font
- Save recording chunks in IndexedDB as they arrive so long takes use less memory
- English and Brazilian Portuguese interface with a remembered language choice (#6)
- Choose among cameras and microphones after turning them on, with remembered choices and fallback to default inputs (#37)
- Save recording chunks in IndexedDB as they arrive so long takes use less memory
- Bangla sample script (`data/script.bn.json`) and local Noto Sans Bengali font
- The app is now called Jm Teleprompter, with a new logo
- Optional subtitles and a draggable logo in recorded videos
- A microphone level meter, and a player to watch each take before you save or delete it
- Install the hosted app on supported phones and computers; the teleprompter and its fonts open offline after one successful visit (#8)
- Your local time and date in the top left corner
- Top bar buttons to open the page on a phone, watch the demo, send feedback and install it as an app; Fork moved to the keyboard shortcuts window
- The font ships with the page, so it paints at once and makes no request to Google (#7)
- Welcome screen with a sample script, framing guides for 9:16, 1:1 and 16:9, a 15, 30 or 60 second length check, and a labelled Share button
- Icon toolbar with tooltips and keyboard shortcuts, and icon buttons for Share, Star and Fork
- Fix the Record button, which did nothing since voice-only recording was added
- Microphone button records your voice only, and a format list next to Record offers the file formats the browser can save: MP4 or WebM for video, M4A, WebM or OGG for audio
- The line at the reading arrows is highlighted and the rest of the script is dimmed, less so with the high contrast setting
- Reading speed shown in words per minute, next to the time left (#5)
- The camera starts without a microphone and records a silent video, with a message saying so (#33)
- Markdown cleanup also removes code fences, HTML comments, task boxes and heading underlines (#34)
- Changing speed from the keyboard while the text scrolls shows the new speed for a moment (#35)
- `+` and `-` keys make the text bigger and smaller (#36)
- Tests for restoring speed and text size, and for the settings a JSON script can set (#39)
- Adjustable text column width slider in the dock (hidden on small screens), saved across reloads (#38)
- Recording filenames now use the local date and time instead of UTC (#32)
- Share button: the system share sheet on phones, or a panel with the main networks and a copy-link button
- Social preview image for links to the page (`docs/social-preview.png`, made from `docs/social-preview.html`)
- Remember the mirror setting after reload (#4)
- Mirror button in the controls, for phones and tablets (#15)
- MP4 recordings use AAC audio where the browser supports it, so they play on iPhone and in QuickTime (#14)
- Page description and social preview tags (#18)
- Release zip built automatically on a version tag (#17)
- Tests for text cleanup and the file-type check (#16)
- Contributor workflow in CONTRIBUTING.md, pull request title check, security policy
- AI involvement disclosure on pull requests, `AGENTS.md` for coding agents, and an AI contribution report

## 1.1.0

- Record video inside the app, with the camera shown behind the script
- Slimmer controls on sideways phones
- Tests run in real time and cover recording

## 1.0.0

First release: scrolling with reading marker, countdown, paste and file import
(`.txt`, `.md`, `.json`), speed and text size controls, mirror mode, full screen,
keyboard shortcuts and browser tests.
