# Changelog

## 0.1.0 — 2026-12-09

First public release.

- `<gesture-control-toggle>` with hotkey (Alt+G), `startGestureControl()`, `useGestureControl()`.
- Move, pinch to click, pinch-and-hold to drag, fist to scroll.
- Two-hand pinch zoom (`zoom-*` actions and a `gesture-zoom` DOM event).
- Named gestures 👍 👎 ✌️ 🤘 🤙 and swipes, with an on-screen notice.
- `gestureConfirm()`: a dialog answered with 👍 / 👎 and a 3-second result countdown.
- Camera preview `small` / `large` / `none`, changeable while running.
- Clear instructions when the camera is blocked by the site or by the OS.
- Scale-independent pose detection, pinch hysteresis, One Euro smoothing.
- MediaPipe WASM pinned to the exact npm version; the `<script>` build loads MediaPipe from the CDN on demand.
