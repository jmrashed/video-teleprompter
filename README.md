<h1 align="center"><img src="docs/logo.svg" alt="Jm Teleprompter" width="360"></h1>

<p align="center">

[![Live app](https://img.shields.io/website?url=https%3A%2F%2Fjmrashed.github.io%2Fvideo-teleprompter%2F&label=live%20app&up_message=online&down_message=offline)](https://jmrashed.github.io/video-teleprompter/)
[![Tests](https://github.com/jmrashed/video-teleprompter/actions/workflows/test.yml/badge.svg)](https://github.com/jmrashed/video-teleprompter/actions/workflows/test.yml)
[![Version](https://img.shields.io/github/v/release/jmrashed/video-teleprompter?label=version)](https://github.com/jmrashed/video-teleprompter/releases/latest)
[![Commit activity](https://img.shields.io/github/commit-activity/m/jmrashed/video-teleprompter?label=commits)](https://github.com/jmrashed/video-teleprompter/commits/main)
[![Last commit](https://img.shields.io/github/last-commit/jmrashed/video-teleprompter)](https://github.com/jmrashed/video-teleprompter/commits/main)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
<br>
[![Stars](https://img.shields.io/github/stars/jmrashed/video-teleprompter?style=flat&logo=github&label=stars&color=ffc247)](https://github.com/jmrashed/video-teleprompter/stargazers)
[![Forks](https://img.shields.io/github/forks/jmrashed/video-teleprompter?style=flat&logo=github&label=forks)](https://github.com/jmrashed/video-teleprompter/forks)
[![Contributors](https://img.shields.io/github/contributors/jmrashed/video-teleprompter)](https://github.com/jmrashed/video-teleprompter/graphs/contributors)
[![Good first issues](https://img.shields.io/github/issues/jmrashed/video-teleprompter/good%20first%20issue?label=good%20first%20issues&color=7057ff)](https://github.com/jmrashed/video-teleprompter/contribute)
[![Pull requests merged](https://img.shields.io/github/issues-search/jmrashed/video-teleprompter?query=is%3Apr%20is%3Amerged&label=PRs%20merged&color=8957e5)](https://github.com/jmrashed/video-teleprompter/pulls?q=is%3Apr+is%3Amerged)

</p>

<p align="center">No sign-up · No analytics · Your script and videos stay on your device · Open source</p>

**Jm Teleprompter** is a free teleprompter for people who record videos or go live while reading a script.
It runs in your browser. No install, no account, no build step.

**Try it now: https://jmrashed.github.io/video-teleprompter/** · [How to use it](https://jmrashed.github.io/video-teleprompter/docs/)

<p align="center">
<a href="https://github.com/jmrashed/video-teleprompter"><img src="https://img.shields.io/badge/%E2%AD%90_Star_this_project-ffc247?style=for-the-badge" alt="Star this project"></a>
<a href="https://github.com/jmrashed/video-teleprompter/fork"><img src="https://img.shields.io/badge/Fork_it-27272f?style=for-the-badge&logo=github" alt="Fork this project"></a>
</p>

<p align="center">If it helps your videos, a star helps other people find it.</p>

**Help wanted:** pick a [good first issue](https://github.com/jmrashed/video-teleprompter/contribute) or test the app on your phone. Questions and ideas go in [Discussions](https://github.com/jmrashed/video-teleprompter/discussions).

![Jm Teleprompter showing a script between amber reading arrows, with the clock, the top buttons and the icon toolbar](docs/screenshot.png)

## See it in action

[![Watch the 51-second demo: how to add a script, play, set the speed and pause](assets/media/demo-poster.jpg)](https://jmrashed.github.io/video-teleprompter/assets/media/demo.mp4)

*51 seconds, with sound and captions. Recorded with the app, then edited to add the drawings.*

## Features

- Smooth scrolling with a reading marker near the top, close to your camera
- 3, 2, 1 countdown, and the time left
- Record yourself while reading, with your camera behind the script, or record your voice only
- Save recordings as MP4, WebM, M4A or OGG, whichever the browser offers
- Paste a script, or open a `.txt`, `.md` or `.json` file (or drop it on the page)
- Adjustable speed and text size, remembered next time
- Drag, mouse wheel or keys to move through the text
- Framing guides for 9:16, 1:1 and 16:9, and a check against a 15, 30 or 60 second video length
- Open it on your phone with a QR code, watch a short demo, send feedback, or install the hosted page as an app
- Subtitles from your script and your own logo, drawn into the recorded video
- Mirror mode for teleprompter glass, and full screen
- Keeps the screen awake where the browser supports it
- Share button: the phone's share sheet, or X, LinkedIn, Facebook, Reddit, WhatsApp, Telegram, email and a copy-link button

## Quick start

1. Download this project.
2. Open `index.html`.
3. Press **Paste script**, then **Play**. To film yourself too, press **Camera**, then **Record**.

Or skip the download and use the [live page](https://jmrashed.github.io/video-teleprompter/).

## Install and use offline

Open the hosted page while connected and let it finish loading once. On browsers that offer
installation, use **Install app** in the top bar or the browser's install menu. On iPhone or
iPad, use Safari's **Share > Add to Home Screen**. You can then reopen the app and read, edit
or record a script without a connection. Camera and microphone permissions still apply.
The optional demo video and external websites need internet. The downloaded zip also works by
double-clicking its index.html, without service workers or installation.

## Record a video

Press **Camera** and allow the camera and microphone, then **Record**. Press **Stop** to watch the take,
then save it to your downloads or delete it and record again. The video has your camera and voice only, not the script. It is never uploaded.
Keep takes short on phones: the video is held in memory until you stop.

## Record your voice only

Press **Microphone** instead of **Camera**, then **Record**. The script scrolls as usual and **Stop** lets you review and save
an audio file. When the browser can record more than one format, a list next to **Record** lets you pick
MP4 or WebM for video, and M4A, WebM or OGG for audio. Browsers cannot record MP3 directly; M4A plays
in the same places.

## Recording and live streaming tips

- Put the window just below or beside your camera so your eyes stay near the lens.
- When streaming with a screen-capture tool, capture your camera or another window, not the teleprompter.
- Do one practice run to set the speed.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Play or pause |
| Up / Down | Faster or slower |
| Page Up / Page Down | Go back or forward |
| R | Start again |
| G | Framing guide |
| M | Mirror |
| F | Full screen |

Presentation remotes that send Page Up and Page Down can move the text.

## Script files

Plain text works: leave an empty line between paragraphs. A `.json` file can also set defaults:

```json
{
  "speed": 20,
  "fontSize": 48,
  "script": ["First paragraph.", "Second paragraph."]
}
```

The page remembers the last script you pasted or opened. Opened by double-click, it cannot read
`data/script.json` by itself, so open that file once. On a web server it is read automatically.

## Put it online

It is a static site. On GitHub: **Settings → Pages → Deploy from a branch**, then choose `main` and `/ (root)`.
Note that `data/script.json` is then public.

## Privacy

Your script and your videos stay on your device; the page does not upload them. The camera and
microphone are used only after you press **Camera** and allow them. The page makes no outside
requests at all; the font ships with it. **Share** sends nothing by itself: a site
opens only when you pick it, and it receives only the link to this page, never your script.

## Browser support

Tested in Microsoft Edge, with a simulated camera for recording. Videos are saved as MP4 or WebM and
voice recordings as M4A, WebM or OGG, depending on the browser. Reports from other browsers and phones are welcome.

## Read while you present

In Chrome or Edge on a computer, **Floating script** opens your script in a small window that stays on
top of other tabs and apps. Share a tab or a window in Zoom or Meet and read from it. If you share your
**entire screen**, the floating window is in the picture too.

## Record your screen

Press **Share screen**, pick a tab, window or screen, then press **Record**. The video holds the screen
and your microphone, without the sound of the shared tab, subtitles or logo. In Chrome and Edge the
floating script opens so you can read while you present.

Press **Camera** while sharing to add your face in a circle at the bottom left. A camera that is already
on moves into the circle. Switch it on or off before you press **Record**.

## Project layout

| Path | What it holds |
|---|---|
| `index.html` | Buttons and page layout |
| `sw.js`, `manifest.webmanifest` | Offline use and installing as an app |
| `assets/css/` | Colours, fonts, sizes |
| `assets/js/teleprompter.js` | Scrolling, controls, loading scripts |
| `assets/js/popout.js` | The floating script window |
| `assets/js/recorder.js` | Camera preview and video recording |
| `assets/js/overlay.js` | Subtitles and logo in recorded videos |
| `assets/js/share.js` | Share button and share panel |
| `assets/js/i18n.js` | English, Portuguese (Brazil), Chinese, Hindi, Spanish, French and Arabic text |
| `assets/js/extras.js` | Top bar buttons and the clock |
| `assets/icons/`, `assets/media/` | App icons and the demo video |
| `data/` | Default and Bangla sample scripts |
| `tests/` | Browser, changelog and report checks |
| `scripts/` | Changelog entries and the AI report |
| `changelog.d/` | [Changelog entries](changelog.d/README.md) waiting for a release |

## Roadmap

| When | Plan |
|---|---|
| Now | Test on [iPhone](https://github.com/jmrashed/video-teleprompter/issues/1), [Firefox and Android](https://github.com/jmrashed/video-teleprompter/issues/2) |

This is a plan, not a promise of dates. What is already done is listed in [CHANGELOG.md](CHANGELOG.md).

## Versions and downloads

Get the latest zip from [Releases](https://github.com/jmrashed/video-teleprompter/releases/latest). Changes are listed in [CHANGELOG.md](CHANGELOG.md).
Versions follow `major.minor.patch`.

## Contributing

Bug reports, ideas and pull requests are welcome. Pick a
[good first issue](https://github.com/jmrashed/video-teleprompter/labels/good%20first%20issue) or a
[help wanted](https://github.com/jmrashed/video-teleprompter/labels/help%20wanted) issue.
Branch names, commit messages, tests and the pull request steps are in [CONTRIBUTING.md](CONTRIBUTING.md).
AI tools and coding agents are welcome; say how much they did, as [AI contributions](docs/AI_CONTRIBUTIONS.md) explains.

## Contributors

Thanks to everyone who has helped build this:

<table>
  <tr>
    <td align="center"><a href="https://github.com/jmrashed"><img src="https://avatars.githubusercontent.com/u/8583051?v=4&s=80" width="80" alt=""><br><sub>jmrashed</sub></a></td>
    <td align="center"><a href="https://github.com/sumitkhond111-del"><img src="https://avatars.githubusercontent.com/u/244887997?v=4&s=80" width="80" alt=""><br><sub>sumitkhond111-del</sub></a></td>
    <td align="center"><a href="https://github.com/Mahak-chauhan"><img src="https://avatars.githubusercontent.com/u/172356613?v=4&s=80" width="80" alt=""><br><sub>Mahak-chauhan</sub></a></td>
    <td align="center"><a href="https://github.com/AtharvKhanna"><img src="https://avatars.githubusercontent.com/u/87224457?v=4&s=80" width="80" alt=""><br><sub>AtharvKhanna</sub></a></td>
    <td align="center"><a href="https://github.com/manishthakare0365"><img src="https://github.com/manishthakare0365.png?size=80" width="80" alt=""><br><sub>manishthakare0365</sub></a></td>
    <td align="center"><a href="https://github.com/pen-rashed"><img src="https://github.com/pen-rashed.png?size=80" width="80" alt=""><br><sub>pen-rashed</sub></a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://github.com/042AditiGupta"><img src="https://github.com/042AditiGupta.png?size=80" width="80" alt=""><br><sub>042AditiGupta</sub></a></td>
    <td align="center"><a href="https://github.com/trydavidqix"><img src="https://github.com/trydavidqix.png?size=80" width="80" alt=""><br><sub>trydavidqix</sub></a></td>
  </tr>
</table>

See the [full contributor graph](https://github.com/jmrashed/video-teleprompter/graphs/contributors).

Released under the [MIT License](LICENSE).
