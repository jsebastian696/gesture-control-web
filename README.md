# gesture-control-web

[![CI](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml/badge.svg)](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/gesture-control-web.svg)](https://www.npmjs.com/package/gesture-control-web)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Control any web page with your hand** in front of the webcam — no mouse, no touch.
Hand tracking runs in the browser with [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker); the video never leaves the device.

**▶ Live demo: [English](https://jsebastian696.github.io/gesture-control-web/?lang=en) · [Español](https://jsebastian696.github.io/gesture-control-web/?lang=es)** · [Leer en español](README.es.md)

| Gesture | Action |
|---|---|
| ✋ move your hand | move the cursor (hover works too) |
| 🤏 pinch thumb + index | click · hold or move while pinching to **drag** |
| ✊ close your fist and move it | **scroll** — like grabbing the page (scrollable boxes too) |
| ✌️ hold for a second | pause / resume |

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

That's it: a button (and **Alt+G**) turns the cursor on and off. The script is ~19 KB. MediaPipe (WASM runtime ~15 MB, compressed in transit) and the hand model (~8 MB) download only when it is turned on, and the browser caches them.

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
| `no-preview` | hide the small camera preview                   | shown   |
| `accent`     | cursor color                                    | `#2dc8ff` |

Events: `gesture-control-start`, `gesture-control-stop`, `gesture-control-error` (`detail.code`, `detail.message`).
Style with `--gesture-button-bg`, `--gesture-button-color`, `--gesture-button-active`, `--gesture-preview-width` or `::part(button)`.

With a bundler: `import 'gesture-control-web/element';`

### JavaScript

```ts
import { startGestureControl } from 'gesture-control-web';

const cursor = await startGestureControl({
  preview: true,
  onAction: (a) => console.log(a.type), // move, click, drag-start, scroll, pause…
});
// later
cursor.stop();
```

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
| `preview` | `true` | small mirrored camera view with the tracked hand |
| `margin` | `0.15` | ignore this fraction of the camera frame at each side, so screen corners are easy to reach |
| `clickMaxMs` / `dragMinPx` | `450` / `28` | when a pinch becomes a drag |
| `scrollSpeed` | `1.6` | fist-scroll multiplier |
| `pauseHoldMs` | `800` | how long to hold ✌️ |
| `pinchPress` / `pinchRelease` | `0.3` / `0.45` | pinch thresholds relative to hand size (hysteresis avoids flicker) |
| `smoothing` | `{ minCutoff: 1.2, beta: 0.02 }` | [One Euro filter](https://gery.casiez.net/1euro/) tuning |
| `modelUrl` / `wasmUrl` | Google / jsDelivr | self-host for offline use or a strict CSP |
| `delegate` | `GPU` | falls back to `CPU` automatically |

## How it works

1. MediaPipe Hand Landmarker gives 21 points per frame.
2. Poses are classified from which fingers are extended, measured relative to the hand's size, so distance to the camera doesn't matter.
3. The cursor follows the index knuckle (steadier than the fingertip while pinching), mirrored, mapped from the central area of the frame and smoothed with a One Euro filter.
4. A pinch freezes the cursor for precision; releasing quickly clicks where you pinched.
5. Clicks, drags and hover are synthetic `pointer*` / `mouse*` events plus `element.click()` and focus.

### Limitations

- Browsers ignore synthetic events for some **native controls**: `<input type="range">` won't slide and `<select>` won't open. Buttons, links, checkboxes, text fields and custom (pointer-event based) widgets work.
- One hand at a time. Good light helps.

## License

[MIT](LICENSE) © Juan Sebastian Nieto

