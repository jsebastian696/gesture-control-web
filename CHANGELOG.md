# Changelog

## 0.1.0 — 2026-12-09

First public release.

- `<gesture-control-toggle>` with hotkey (Alt+G), `startGestureControl()`, `useGestureControl()`.
- Move, pinch to click, pinch-and-hold to drag, fist to scroll, ✌️ to pause.
- Scale-independent pose detection, pinch hysteresis, One Euro smoothing.
- MediaPipe WASM pinned to the exact npm version; the `<script>` build loads MediaPipe from the CDN on demand.
