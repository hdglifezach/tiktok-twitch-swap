// Runs in the TikTok page itself. TikTok keeps pulling keyboard focus back to its own
// elements, which kicks you out of the Twitch chat box. Ignore those focus calls while
// a Twitch frame has focus.
(() => {
  const twitchHasFocus = () => {
    const a = document.activeElement;
    return a && a.tagName === "IFRAME" && /twitch\.tv/.test(a.src);
  };
  const origFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...args) {
    if (twitchHasFocus() && this.tagName !== "IFRAME") return;
    return origFocus.apply(this, args);
  };
  const origBlur = HTMLElement.prototype.blur;
  HTMLElement.prototype.blur = function (...args) {
    if (this.tagName === "IFRAME" && /twitch\.tv/.test(this.src)) return;
    return origBlur.apply(this, args);
  };
})();
