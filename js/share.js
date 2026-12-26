const shareButton = $("share-button"), shareDialog = $("share"), copyButton = $("copy-link");
const livePage = "https://jmrashed.github.io/video-teleprompter/";
const shareTitle = "Jm Teleprompter: free, in your browser";
const shareText = "A free teleprompter that runs in your browser. No sign-up, no install, and your script stays on your device.";
let copyTimer;

// Opened by double-click, the address is a file on this computer, so share the live page instead.
const shareUrl = () => /^https?:$/.test(location.protocol) ? location.origin + location.pathname : livePage;

const shareTargets = {
    x: (url, text) => `https://x.com/intent/tweet?text=${text}&url=${url}`,
    linkedin: url => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    facebook: url => `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    reddit: (url, text, title) => `https://www.reddit.com/submit?url=${url}&title=${title}`,
    whatsapp: (url, text) => `https://wa.me/?text=${text}%20${url}`,
    telegram: (url, text) => `https://t.me/share/url?url=${url}&text=${text}`,
    email: (url, text, title) => `mailto:?subject=${title}&body=${text}%0A%0A${url}`
};

// Phones and tablets get their own share sheet, with every app the person uses.
function share() {
    pause();
    if (navigator.share && matchMedia("(pointer: coarse)").matches) nativeShare();
    else openSharePanel();
}

function nativeShare() {
    navigator.share({ title: shareTitle, text: shareText, url: shareUrl() })
        .catch(error => { if (error.name !== "AbortError") openSharePanel(); });
}

function openSharePanel() {
    const url = shareUrl();
    for (const link of shareDialog.querySelectorAll("[data-network]")) {
        link.href = shareTargets[link.dataset.network](...[url, shareText, shareTitle].map(encodeURIComponent));
    }
    $("share-url").value = url;
    $("share-more").hidden = !navigator.share;
    copyButton.textContent = "Copy link";
    if (!shareDialog.open) shareDialog.showModal();
}

async function copyLink() {
    clearTimeout(copyTimer);
    try {
        await navigator.clipboard.writeText(shareUrl());
        copyButton.textContent = "Copied ✓";
        copyTimer = setTimeout(() => copyButton.textContent = "Copy link", 2000);
    } catch {
        $("share-url").select();
        copyButton.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? "Press ⌘C" : "Press Ctrl+C";
    }
}

shareButton.addEventListener("click", share);
copyButton.addEventListener("click", copyLink);
$("share-url").addEventListener("focus", function () { this.select(); });
$("share-more").addEventListener("click", () => { shareDialog.close(); nativeShare(); });
shareDialog.querySelectorAll("[data-network]").forEach(link => link.addEventListener("click", () => shareDialog.close()));
// a click on the dimmed page around the panel closes it
shareDialog.addEventListener("click", e => {
    const box = shareDialog.getBoundingClientRect();
    if (e.target === shareDialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) {
        shareDialog.close();
    }
});
