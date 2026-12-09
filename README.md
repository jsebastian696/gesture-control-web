# gesture-control-web

[![CI](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml/badge.svg)](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/gesture-control-web.svg)](https://www.npmjs.com/package/gesture-control-web)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Control any web page with your hand** in front of the webcam — no mouse, no touch.
Hand tracking runs in the browser with [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker); the video never leaves the device.

**▶ Live demo: [English](https://jsebastian696.github.io/gesture-control-web/?lang=en) · [Español](https://jsebastian696.github.io/gesture-control-web/?lang=es)** · [Leer en español](README.es.md)

| Gesture | What happens |
|---|---|
| ✋ move your hand | move the cursor (hover works too) |
| 🤏 pinch thumb + index | click · hold or move while pinching to **drag** (sliders, kanban cards…) |
| ✊ close your fist and move it | **scroll** — like grabbing the page (scrollable boxes too) |
| 🙌 pinch with **both hands** and spread / close them | **zoom** an image, a map, a chart… |
| 👍 👎 ✌️ 🤘 🤙 hold for a moment | named `gesture` events — e.g. ✌️ opens a dialog answered with 👍 / 👎 |
| 👋 sweep your palm quickly to one side, like turning a page | `swipe-left` (towards your left) / `swipe-right` — books, slides, carousels |

A big "👍 Thumbs up" notice shows every recognized gesture. The camera view can float in a corner (`small` / `large`) or sit inside your layout with `preview-target`.

Good for touchless kiosks, operating rooms and kitchens, accessibility, presentations and demos.

## Install

```bash
npm install gesture-control-web
```

or, without a build step:

```html
<script src="https://cdn.jsdelivr.net/npm/gesture-control-web/dist/gesture-control.global.js"></script>
<gesture-control-toggle></gesture-control-toggle>
```

That's it: a button (and **Alt+G**) turns the cursor on and off. The script is ~30 KB. MediaPipe (WASM runtime ~15 MB, compressed in transit) and the hand model (~8 MB) download only when it is turned on, and the browser caches them.

> The camera only works on **https** (or `localhost`).

## Usage

### The element

```html
<gesture-control-toggle lang="es" hotkey="Ctrl+Shift+G">Hands-free</gesture-control-toggle>
```

| Attribute    | Meaning                                         | Default |
|--------------|-------------------------------------------------|---------|
| `lang`       | `es`, `en`, `pt` for labels and messages        | page language |
| `hotkey`     | keyboard shortcut, or `none`                    | `Alt+G` |
| `preview`    | floating camera view: `small`, `large` or `none` — can change while running | `small` |
| `preview-target` | CSS selector of an element to put the camera view in (e.g. a sidebar) | floating |
| `accent`     | cursor color                                    | `#2dc8ff` |

Events: `gesture-control-start`, `gesture-control-stop`, `gesture-control-error` (`detail.code`, `detail.message`).
Style with `--gesture-button-bg`, `--gesture-button-color`, `--gesture-button-active`, `--gesture-preview-width` or `::part(button)`.

With a bundler: `import 'gesture-control-web/element';`

### JavaScript

```ts
import { startGestureControl } from 'gesture-control-web';

const control = await startGestureControl({
  preview: 'large',
  onAction: (a) => console.log(a.type), // move, click, drag-start, scroll, gesture, zoom…
});
control.setPreview('small'); // while running
control.stop();
```

### Named gestures, swipes and zoom

```ts
window.addEventListener('gesture-control', (e) => {
  const a = e.detail;
  if (a.type === 'gesture' && a.name === 'swipe-left') nextSlide();
  if (a.type === 'gesture' && a.name === 'rock') party();
});

// Two-hand zoom is also fired as a 'gesture-zoom' event on the element under the hands:
image.addEventListener('gesture-zoom', (e) => {
  const { phase, scale } = e.detail; // phase: 'start' | 'move' | 'end'; scale relative to the start
});
```

Gesture names: `thumbs-up`, `thumbs-down`, `peace`, `rock`, `call`, `swipe-left`, `swipe-right`. Each fires once per hold.

### Confirm with 👍 / 👎

```ts
import { gestureConfirm } from 'gesture-control-web';

const answer = await gestureConfirm({
  title: 'Approve the request?',
  acceptedText: 'Got it! Request approved',
  rejectedText: 'Request rejected',
});
// 'accepted' | 'rejected' | 'dismissed'
```

A dialog asks the question; 👍 accepts, 👎 rejects (its buttons, Enter and Escape work too). The answer shows in green or red with a 3-second countdown, then the dialog closes.

Every action is also dispatched on `window` as a `gesture-control` event. Set `drivePage: false` to receive the actions without clicking or scrolling anything — e.g. to drive a canvas, a game or a slideshow:

```ts
startGestureControl({ drivePage: false, onAction: (a) => a.type === 'click' && nextSlide() });
```

### React

```tsx
import { useGestureControl } from 'gesture-control-web/react';

function HandsFree() {
  const { toggle, active, loading, error } = useGestureControl();
  return <button onClick={toggle} disabled={loading}>{active ? 'Stop' : '✋ Hands-free'}</button>;
}
```

### Just the gesture logic

`GestureEngine` turns hand landmarks into actions and has no DOM dependency, so you can feed it landmarks from any source (MediaPipe in a worker, recorded data, tests):

```ts
import { GestureEngine } from 'gesture-control-web';

const engine = new GestureEngine({ viewport: () => ({ width: 1920, height: 1080 }) });
const actions = engine.update(landmarks /* 21 points, 0..1 */, performance.now());
```

## Options

| Option | Default | |
|---|---|---|
| `preview` | `'small'` | mirrored camera view with the tracked hands: `'small'`, `'large'`, `'none'` |
| `previewTarget` | — | element or selector to put the camera view in, instead of floating |
| `hud` | `true` | big notice for every recognized gesture |
| `numHands` | `2` | `2` enables the two-hand zoom; `1` is a bit lighter |
| `lang` | page language | `es`, `en`, `pt` for the notices |
| `margin` | `0.15` | ignore this fraction of the camera frame at each side, so screen corners are easy to reach |
| `clickMaxMs` / `dragMinPx` | `450` / `28` | when a pinch becomes a drag |
| `scrollSpeed` | `1.1` | fist-scroll multiplier |
| `fistHoldMs` | `150` | a fist must be steady this long before it scrolls |
| `gestureHoldMs` | `350` | how long to hold 👍 👎 ✌️ 🤘 🤙 |
| `swipeDistance` / `swipeMs` | `0.18` / `400` | a page turn moves the palm 18 % of the camera width within 400 ms |
| `pinchPress` / `pinchRelease` | `0.3` / `0.45` | pinch thresholds relative to hand size (hysteresis avoids flicker) |
| `smoothing` | `{ minCutoff: 1.2, beta: 0.02 }` | [One Euro filter](https://gery.casiez.net/1euro/) tuning |
| `modelUrl` / `wasmUrl` | Google / jsDelivr | self-host for offline use or a strict CSP |
| `delegate` | `GPU` | falls back to `CPU` automatically |

## How it works

1. MediaPipe Hand Landmarker gives 21 points per frame.
2. Poses are classified from which fingers are extended and where the thumb points, measured relative to the hand's size, so distance to the camera doesn't matter.
3. The cursor follows the index knuckle (steadier than the fingertip while pinching), mirrored, mapped from the central area of the frame and smoothed with a One Euro filter.
4. A pinch freezes the cursor for precision; releasing quickly clicks where you pinched.
5. Clicks, drags and hover are synthetic `pointer*` / `mouse*` events plus `element.click()` and focus (also inside web components).
6. Held poses fire once; two hands pinching switch to zoom and never click.
7. A pinch is recognised by the index staying forward to meet the thumb, so curling the other fingers never turns it into a fist (scroll).
8. A page turn follows the palm centre (not the fingers, which blur when moving fast) and ignores the hand coming back right after.

### Limitations

- Browsers ignore synthetic events for some **native controls**: `<input type="range">` won't slide and `<select>` won't open. Buttons, links, checkboxes, text fields and custom (pointer-event based) widgets work.
- HTML5 drag and drop (`draggable="true"`) ignores synthetic events: use pointer-event based drag and drop, as most libraries and the demo's kanban do.
- Good light helps; keep your hands about half a meter from the camera.

## License

[MIT](LICENSE) © Juan Sebastian Nieto

