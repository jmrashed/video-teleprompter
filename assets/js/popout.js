// The script again, in a small window that stays on top of other tabs and apps.
// Uses teleprompter.js. Needs Document Picture-in-Picture: Chrome and Edge on computers.
class Popout {
    button = $("popout-button");
    window = null;
    text = null;    // the script currently written in the floating window
    requestWindow = () => documentPictureInPicture.requestWindow({ width: 480, height: 320 });

    constructor() {
        this.button.hidden = !("documentPictureInPicture" in window);
        this.button.addEventListener("click", () => {
            if (this.window) return this.close();
            this.open().catch(() => toast("Could not open the floating window"));
        });
        addEventListener("languagechange", () => this.update());
    }

    async open() {
        if (this.window) return;
        const view = await this.requestWindow(), doc = view.document;
        const create = (tag, className, parent) => {
            const element = parent.appendChild(doc.createElement(tag));
            element.className = className;
            return element;
        };
        doc.head.replaceChildren(Object.assign(doc.createElement("link"),
            { rel: "stylesheet", href: new URL("assets/css/teleprompter.css", document.baseURI).href }));
        doc.body.replaceChildren();
        doc.body.className = "popout";
        this.view = create("div", "popout-view", doc.body);
        this.speech = create("div", "popout-speech", this.view);
        this.speech.dir = "auto";
        this.count = create("div", "popout-count", this.view);
        create("div", "popout-cue", doc.body);
        const bar = create("div", "popout-bar", doc.body);
        this.buttons = [
            ["restart", "⟲", "Start again", restart],
            ["slower", "−", "Slower", () => changeSpeed(-1)],
            ["toggle", "", "Play", toggle],
            ["faster", "+", "Faster", () => changeSpeed(1)],
            ["smaller", "A−", "Smaller text", () => changeFont(-1)],
            ["bigger", "A+", "Bigger text", () => changeFont(1)]
        ].map(([name, sign, label, action]) => {
            const button = create("button", "", bar);
            button.type = "button";
            button.dataset.pop = name;
            button.textContent = sign;
            button.addEventListener("mousedown", e => e.preventDefault()); // Space must keep meaning play or pause
            button.addEventListener("click", action);
            return { button, name, label };
        });

        // a frame already asked of this tab would stall once the tab is hidden
        if (playing) cancelAnimationFrame(frame);
        this.window = view;
        this.text = null;
        if (playing) {
            frame = view.requestAnimationFrame(animate);
            keepAwake();
        }
        view.addEventListener("keydown", handleKey);
        view.addEventListener("resize", () => this.update());
        view.addEventListener("pagehide", () => { if (this.window === view) this.closed(); });
        doc.head.firstChild.addEventListener("load", () => this.update()); // the sizes are known only now
        this.button.setAttribute("aria-pressed", "true");
        this.update();
    }

    close() {
        const view = this.window;
        this.closed();
        view.close();
    }

    closed() {
        pause(); // first, so the pending frame is cancelled on the window that was asked for it
        this.window = null;
        this.button.setAttribute("aria-pressed", "false");
    }

    // Follows the main page: the same text, and the same share of it already read.
    update() {
        if (!this.window) return;
        if (speech.textContent !== this.text) this.speech.textContent = this.text = speech.textContent;
        const size = Math.round(fontSize * .6);
        this.speech.style.fontSize = size + "px";
        const travel = Math.max(0, this.speech.offsetHeight - size * 1.6);
        this.speech.style.transform = `translateY(${this.window.innerHeight * .35 - place * travel}px)`;
        this.view.classList.toggle("mirrored", document.body.classList.contains("mirror"));
        write(this.count, $("countdown").textContent);
        for (const { button, name, label } of this.buttons) {
            const key = name !== "toggle" ? label : countTimer ? "Cancel" : playing ? "Pause" : "Play";
            button.title = t(key);
            button.setAttribute("aria-label", t(key));
            if (name === "toggle") write(button, t(key));
        }
    }
}

const popout = new Popout();
