# Changelog

## 0.2.0 — 2026-12-09

- **Page turn:** the sideways palm sweep (`swipe-left` / `swipe-right`) is now reliable: it follows the palm centre in camera space, tolerates blurred fingers while moving fast, works near the frame edges and ignores the hand coming back. Defaults: 18 % of the camera width within 400 ms.
- **`previewTarget` / `preview-target`:** put the camera view inside your own layout (e.g. a sticky sidebar) instead of floating in a corner.
- Demo: two-column layout with the camera and a live gesture board always visible, a book to page through, kanban drag and drop, two-hand zoom.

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
