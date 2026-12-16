# TikTok Twitch Swap

A Chrome extension for watching a TikTok LIVE and a Twitch stream together: it swaps the TikTok LIVE video for a Twitch
player and shows Twitch chat on the left, while TikTok chat keeps working on the right.

## Features
- Twitch channel dropdown over the player; stream and chat change together, and your choice is saved.
- "Other channel / URL..." takes any Twitch username or full channel link.
- Video toggle, chat toggle and a popout button.
- Fullscreen keeps working on the swapped player.

## Install
1. Download or clone this repo.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick this folder.
3. Open a TikTok LIVE tab (refresh it if it was already open).

Change the preset channels at the top of `content.js` (`DEFAULT_CHANNEL`, `PRESET_CHANNELS`).

## License
MIT
