// Swaps the TikTok LIVE video for a Twitch player, and shows Twitch chat on the left.
// TikTok chat keeps working on the right.
const DEFAULT_CHANNEL = "avgfps420";
const PRESET_CHANNELS = ["avgfps420"];
const CHAT_WIDTH = 340;

let channel = DEFAULT_CHANNEL;
let enabled = true;
let chatEnabled = true;
let overlay = null;
let chatFrame = null;
let hiddenVideo = null;

// Accept a channel name, @name, or a Twitch channel URL, never an arbitrary URL.
function normalizeChannel(value) {
  if (typeof value !== "string") return null;
  let name = value.trim();
  if (/^(?:https?:\/\/)?(?:(?:www|m)\.)?twitch\.tv\//i.test(name)) {
    try {
      const url = new URL(/^https?:\/\//i.test(name) ? name : `https://${name}`);
      name = url.pathname.replace(/^\//, "").replace(/\/$/, "");
    } catch { return null; }
  } else {
    name = name.replace(/^@/, "");
  }
  return /^[a-z0-9_]{1,25}$/i.test(name) ? name.toLowerCase() : null;
}

function setChannel(value) {
  const next = normalizeChannel(value);
  if (!next) return false;
  if (next !== channel) {
    channel = next;
    chrome.storage.sync.set({ channel });
    // Reload both frames together, including when chat is currently hidden.
    removeOverlay();
  }
  tick();
  updateBtn();
  return true;
}

const isLivePage = () => /\/live(\/|$|\?)/.test(location.pathname);

// The live player is the biggest <video> on the page.
function findLiveVideo() {
  let best = null, bestArea = 0;
  for (const v of document.querySelectorAll("video")) {
    const r = v.getBoundingClientRect();
    const area = r.width * r.height;
    if (area > bestArea) { best = v; bestArea = area; }
  }
  return bestArea > 40000 ? best : null;
}

function twitchUrl() {
  const parent = location.hostname;
  return `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${parent}&autoplay=true&muted=false`;
}

function twitchChatUrl() {
  const parent = location.hostname;
  return `https://www.twitch.tv/embed/${encodeURIComponent(channel)}/chat?parent=${parent}&darkpopout`;
}

function makeFrame(src) {
  const f = document.createElement("iframe");
  f.src = src;
  // Keep fullscreen out of `allow`: combining it with allowfullscreen makes
  // Chromium log a permissions-policy warning, including if the host adds it.
  f.allow = "autoplay; clipboard-write";
  f.allowFullscreen = true;
  // Top-most layer so no invisible TikTok element sits over the chat box and eats clicks.
  Object.assign(f.style, { position: "fixed", zIndex: 2147483646, border: "0", background: "#18181b", pointerEvents: "auto" });
  document.body.appendChild(f);
  return f;
}

// Twitch disables embedded chat if ANY page element overlaps it ("blocked by an element").
// A popover lives in the browser's top layer, above everything TikTok draws.
function makeChatFrame() {
  const wrap = document.createElement("div");
  wrap.setAttribute("popover", "manual");
  Object.assign(wrap.style, {
    position: "fixed", inset: "auto", margin: "0", padding: "0", border: "0",
    overflow: "hidden", background: "#18181b",
  });
  const f = document.createElement("iframe");
  f.src = twitchChatUrl();
  f.allow = "clipboard-write";
  Object.assign(f.style, { width: "100%", height: "100%", border: "0", display: "block" });
  wrap.appendChild(f);
  document.documentElement.appendChild(wrap);
  wrap.showPopover();
  return wrap;
}

function removeChat() {
  chatFrame?.remove();
  chatFrame = null;
}

function removeOverlay() {
  overlay?.remove();
  overlay = null;
  removeChat();
  if (hiddenVideo) {
    hiddenVideo.style.opacity = "";
    hiddenVideo = null;
  }
}

function place(video) {
  // Cover the video's container so the Twitch player fills the whole player area.
  const box = video.parentElement.getBoundingClientRect();
  let left = box.left;

  if (chatFrame) {
    // Chat runs down the left edge; push the player right if they'd overlap.
    Object.assign(chatFrame.style, {
      top: box.top + "px",
      left: "0px",
      width: CHAT_WIDTH + "px",
      height: window.innerHeight - box.top + "px",
    });
    left = Math.max(box.left, CHAT_WIDTH + 6);
  }

  Object.assign(overlay.style, {
    top: box.top + "px",
    left: left + "px",
    width: Math.max(200, box.right - left) + "px",
    height: box.height + "px",
  });
  Object.assign(controls.style, { top: box.top + 8 + "px", left: left + 8 + "px", bottom: "" });
  controls.style.maxWidth = Math.max(200, box.right - left - 16) + "px";
}

function tick() {
  if (!enabled || !isLivePage()) { removeOverlay(); return; }
  const video = findLiveVideo();
  if (!video) return;

  // Keep the TikTok stream silent and invisible (it stays connected so chat works).
  video.muted = true;
  video.style.opacity = "0";
  hiddenVideo = video;

  if (!overlay) overlay = makeFrame(twitchUrl());
  if (chatEnabled && !chatFrame) chatFrame = makeChatFrame();
  // Something else (a TikTok popup) may have taken the top layer; re-show to stay on top.
  if (chatFrame && !chatFrame.matches(":popover-open")) chatFrame.showPopover();
  if (!chatEnabled) removeChat();
  place(video);
}

// Toggle buttons, pinned to the top-left corner of the player.
const controls = document.createElement("div");
controls.setAttribute("aria-label", "Twitch stream and chat controls");
Object.assign(controls.style, { position: "fixed", left: "12px", bottom: "12px", zIndex: 2147483647, display: "none", gap: "6px", flexWrap: "wrap", alignItems: "center", maxWidth: "calc(100vw - 24px)" });

const channelSelect = document.createElement("select");
channelSelect.setAttribute("aria-label", "Twitch channel");
channelSelect.title = "Switch both Twitch stream and chat";
Object.assign(channelSelect.style, {
  padding: "6px 8px", borderRadius: "8px", border: "1px solid #9146ff",
  background: "#18181b", color: "#fff", font: "600 12px sans-serif", cursor: "pointer", maxWidth: "100%",
});
for (const name of PRESET_CHANNELS) {
  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  channelSelect.appendChild(option);
}
const savedOption = document.createElement("option");
savedOption.hidden = true;
channelSelect.appendChild(savedOption);
const customOption = document.createElement("option");
customOption.value = "__custom__";
customOption.textContent = "Other channel / URL...";
channelSelect.appendChild(customOption);
controls.appendChild(channelSelect);

function askChannel() {
  const next = prompt("Twitch channel name or URL (changes stream and chat):", channel);
  if (next !== null && !setChannel(next)) {
    alert("Enter a Twitch channel name or a link like https://www.twitch.tv/yourchannel");
  }
  updateBtn();
}
channelSelect.onchange = () => {
  if (channelSelect.value === "__custom__") askChannel();
  else setChannel(channelSelect.value);
};

function makeButton() {
  const b = document.createElement("button");
  Object.assign(b.style, {
    padding: "6px 10px", borderRadius: "8px", border: "0",
    background: "#9146FF", color: "#fff", font: "600 12px sans-serif", cursor: "pointer", opacity: "0.9",
  });
  controls.appendChild(b);
  return b;
}
const btn = makeButton();
const chatBtn = makeButton();
// Backup: Twitch's own popout chat in a small separate window (always lets you type).
const popBtn = makeButton();
popBtn.textContent = "Pop out Twitch chat";
popBtn.onclick = () => window.open(`https://www.twitch.tv/popout/${encodeURIComponent(channel)}/chat?popout=`, "twitchchat", "width=360,height=800");

const versionLabel = document.createElement("span");
versionLabel.textContent = "Swap v1.1.2";
Object.assign(versionLabel.style, { padding: "4px 6px", borderRadius: "6px", background: "#18181b", color: "#ccc", font: "11px sans-serif" });
controls.appendChild(versionLabel);

function updateBtn() {
  const custom = !PRESET_CHANNELS.includes(channel);
  savedOption.hidden = !custom;
  savedOption.value = custom ? channel : "__saved__";
  savedOption.textContent = custom ? channel : "Saved channel";
  channelSelect.value = channel;
  btn.textContent = enabled ? "Show TikTok video" : "Show Twitch video";
  btn.title = `Selected Twitch channel: ${channel}. Right-click to enter a channel name or URL.`;
  chatBtn.textContent = chatEnabled ? "Hide Twitch chat" : "Show Twitch chat";
  chatBtn.style.display = enabled ? "block" : "none";
  popBtn.style.display = enabled ? "block" : "none";
  controls.style.display = isLivePage() ? "flex" : "none";
  if (!enabled) Object.assign(controls.style, { top: "", left: "12px", bottom: "12px", maxWidth: "calc(100vw - 24px)" });
}
btn.onclick = () => {
  enabled = !enabled;
  chrome.storage.sync.set({ enabled });
  tick();
  updateBtn();
};
chatBtn.onclick = () => {
  chatEnabled = !chatEnabled;
  chrome.storage.sync.set({ chatEnabled });
  tick();
  updateBtn();
};
// Right-click the main button to change the channel.
btn.oncontextmenu = (e) => {
  e.preventDefault();
  askChannel();
};
document.body.appendChild(controls);

// Restore only after controls exist, so the initial layout and dropdown agree.
chrome.storage.sync.get({ channel: DEFAULT_CHANNEL, enabled: true, chatEnabled: true }, (s) => {
  channel = normalizeChannel(s.channel) || DEFAULT_CHANNEL;
  enabled = s.enabled;
  chatEnabled = s.chatEnabled;
  tick();
  updateBtn();
});

// Keep other open TikTok tabs in sync with the saved selection.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  if (changes.channel) {
    const next = normalizeChannel(changes.channel.newValue) || DEFAULT_CHANNEL;
    if (next !== channel) { channel = next; removeOverlay(); }
  }
  if (changes.enabled) enabled = changes.enabled.newValue !== false;
  if (changes.chatEnabled) chatEnabled = changes.chatEnabled.newValue !== false;
  tick();
  updateBtn();
});

// TikTok is a single-page app, so keep checking for the player and layout changes.
setInterval(() => { tick(); updateBtn(); }, 500);
window.addEventListener("resize", tick);
