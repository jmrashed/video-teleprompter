// Decoration only: mouse tilt, the particle background and the countdown flip.
// Also loaded by the help page, so it must not rely on the other scripts.
(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const MAX_TILT = 7; // degrees

    // Elements marked data-tilt lean towards the mouse. A finger scrolls instead, so touch is ignored.
    const tilted = document.querySelectorAll("[data-tilt]");
    function lean(element, x, y) {
        for (const [name, value] of [["--tilt-x", x], ["--tilt-y", y]]) {
            value === null ? element.style.removeProperty(name) : element.style.setProperty(name, value.toFixed(2) + "deg");
        }
    }
    const clamp = value => Math.max(-1, Math.min(1, value));
    let pointer = { x: 0, y: 0 }; // -1 to 1 from the middle of the window, also moves the particles
    addEventListener("pointermove", e => {
        const follow = e.pointerType !== "touch" && !still.matches;
        pointer = follow ? { x: clamp(e.clientX / innerWidth * 2 - 1), y: clamp(e.clientY / innerHeight * 2 - 1) } : { x: 0, y: 0 };
        for (const element of tilted) {
            const box = element.getBoundingClientRect();
            if (!follow || !box.width) { lean(element, null, null); continue; }
            lean(element,
                -clamp((e.clientY - box.top - box.height / 2) / (innerHeight / 2)) * MAX_TILT,
                clamp((e.clientX - box.left - box.width / 2) / (innerWidth / 2)) * MAX_TILT);
        }
    });
    document.documentElement.addEventListener("pointerleave", () => tilted.forEach(element => lean(element, null, null)));

    // canvas.particles drifts while its host (data-for, or the parent) can be seen.
    function particles(canvas) {
        const host = document.getElementById(canvas.dataset.for) || canvas.parentElement;
        const context = canvas.getContext("2d");
        const dots = Array.from({ length: 45 }, () => ({ x: Math.random(), y: Math.random(), depth: .25 + Math.random() * .75 }));
        let frame = 0, last = 0, onScreen = true;

        function draw(now) {
            const { clientWidth: width, clientHeight: height } = canvas;
            const ratio = Math.min(devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
                canvas.width = Math.round(width * ratio);
                canvas.height = Math.round(height * ratio);
            }
            const seconds = Math.min(now - last, 100) / 1000;
            last = now;
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            context.clearRect(0, 0, width, height);
            context.fillStyle = "#ffc247";
            for (const dot of dots) {
                dot.y = (dot.y - dot.depth * seconds * .015 + 1) % 1; // nearer dots rise faster
                context.globalAlpha = dot.depth * .4;
                context.beginPath();
                context.arc(dot.x * width - pointer.x * dot.depth * 24, dot.y * height - pointer.y * dot.depth * 24,
                    dot.depth * 2.4, 0, Math.PI * 2);
                context.fill();
            }
            frame = requestAnimationFrame(draw);
        }

        function sync() {
            const run = !host.hidden && !document.hidden && !still.matches && onScreen
                && !document.body.classList.contains("filming"); // recording needs the frames
            if (run === !!frame) return;
            if (run) {
                last = performance.now();
                frame = requestAnimationFrame(draw);
                canvas.dataset.running = "true";
            } else {
                cancelAnimationFrame(frame);
                frame = 0;
                context.clearRect(0, 0, canvas.width, canvas.height);
                delete canvas.dataset.running;
            }
        }

        const watch = new MutationObserver(sync);
        watch.observe(host, { attributeFilter: ["hidden"] });
        watch.observe(document.body, { attributeFilter: ["class"] });
        new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(canvas);
        document.addEventListener("visibilitychange", sync);
        still.addEventListener("change", sync);
        sync();
    }
    document.querySelectorAll("canvas.particles").forEach(particles);

    // each new countdown number flips towards you
    const countdown = document.getElementById("countdown");
    if (countdown) {
        new MutationObserver(() => {
            if (!countdown.textContent || still.matches) return;
            countdown.animate([
                { transform: "perspective(600px) rotateX(-90deg) scale(.6)", opacity: 0 },
                { transform: "perspective(600px) rotateX(0) scale(1)", opacity: 1 }
            ], { duration: 350, easing: "cubic-bezier(.2, .8, .3, 1.2)" });
        }).observe(countdown, { childList: true });
    }
})();
