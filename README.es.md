# gesture-control-web

[![CI](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml/badge.svg)](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/gesture-control-web.svg)](https://www.npmjs.com/package/gesture-control-web)
[![licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

**Controla cualquier página web con la mano** frente a la cámara, sin mouse y sin tocar la pantalla.
El reconocimiento de manos corre en el navegador con [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker); el video nunca sale del equipo.

**▶ Demo en vivo: [Español](https://jsebastian696.github.io/gesture-control-web/?lang=es) · [English](https://jsebastian696.github.io/gesture-control-web/?lang=en)** · [Read in English](README.md)

| Gesto | Qué hace |
|---|---|
| ✋ mover la mano | mueve el cursor (el hover también funciona) |
| 🤏 juntar pulgar e índice | clic · mantén o mueve mientras pellizcas para **arrastrar** (controles, tarjetas de un kanban…) |
| ✊ cerrar el puño y moverlo | **desplazarse** — como agarrar la página (también cajas con scroll) |
| 🙌 pellizcar con **las dos manos** y separarlas / juntarlas | **zoom** a una imagen, un mapa, una gráfica… |
| 👍 👎 ✌️ 🤘 🤙 sostener un momento | eventos `gesture` con nombre — p. ej. ✌️ abre una ventana que se responde con 👍 / 👎 |
| 👋 pasar la palma rápido hacia un lado, como pasando una página | `swipe-left` (hacia tu izquierda) / `swipe-right` — libros, diapositivas, carruseles |

Cada gesto reconocido muestra un aviso grande («👍 Pulgar arriba»). La cámara puede flotar en una esquina (`small` / `large`) o ir dentro de tu diseño con `preview-target`.

Útil para kioscos sin contacto, quirófanos y cocinas, accesibilidad, presentaciones y demos.

## Instalación

```bash
npm install gesture-control-web
```

o, sin compilar nada:

```html
<script src="https://cdn.jsdelivr.net/npm/gesture-control-web/dist/gesture-control.global.js"></script>
<gesture-control-toggle lang="es"></gesture-control-toggle>
```

Eso es todo: un botón (y **Alt+G**) prende y apaga el cursor. El script pesa ~30 KB. MediaPipe (motor WASM de ~15 MB, comprimido al descargarse) y el modelo de manos (~8 MB) se descargan solo cuando se activa, y el navegador los guarda en caché.

> La cámara solo funciona en **https** (o `localhost`).

## Uso

### El elemento

```html
<gesture-control-toggle lang="es" hotkey="Ctrl+Shift+G">Manos libres</gesture-control-toggle>
```

| Atributo     | Significado                                   | Por defecto        |
|--------------|-----------------------------------------------|--------------------|
| `lang`       | `es`, `en`, `pt` para textos y mensajes       | idioma de la página |
| `hotkey`     | atajo de teclado, o `none`                    | `Alt+G`            |
| `preview`    | cámara flotante: `small`, `large` o `none` — se puede cambiar en vivo | `small` |
| `preview-target` | selector CSS de un elemento donde poner la cámara (p. ej. una barra lateral) | flotante |
| `accent`     | color del cursor                              | `#2dc8ff`          |

Eventos: `gesture-control-start`, `gesture-control-stop`, `gesture-control-error` (`detail.code`, `detail.message`).
Personalízalo con `--gesture-button-bg`, `--gesture-button-color`, `--gesture-button-active`, `--gesture-preview-width` o `::part(button)`.

Con un bundler: `import 'gesture-control-web/element';`

### JavaScript

```ts
import { startGestureControl } from 'gesture-control-web';

const control = await startGestureControl({
  preview: 'large',
  onAction: (a) => console.log(a.type), // move, click, drag-start, scroll, gesture, zoom…
});
control.setPreview('small'); // en vivo
control.stop();
```

### Gestos con nombre, deslizar y zoom

```ts
window.addEventListener('gesture-control', (e) => {
  const a = e.detail;
  if (a.type === 'gesture' && a.name === 'swipe-left') siguienteDiapositiva();
  if (a.type === 'gesture' && a.name === 'rock') fiesta();
});

// El zoom con dos manos también llega como evento 'gesture-zoom' al elemento que está bajo las manos:
imagen.addEventListener('gesture-zoom', (e) => {
  const { phase, scale } = e.detail; // phase: 'start' | 'move' | 'end'; scale relativa al inicio
});
```

Nombres: `thumbs-up`, `thumbs-down`, `peace`, `rock`, `call`, `swipe-left`, `swipe-right`. Cada uno se dispara una vez por gesto sostenido.

### Confirmar con 👍 / 👎

```ts
import { gestureConfirm } from 'gesture-control-web';

const respuesta = await gestureConfirm({
  lang: 'es',
  title: '¿Aprobar la solicitud?',
  acceptedText: '¡Captado! Solicitud aprobada',
  rejectedText: 'Solicitud rechazada',
});
// 'accepted' | 'rejected' | 'dismissed'
```

Una ventana hace la pregunta; 👍 acepta y 👎 rechaza (sus botones, Enter y Escape también funcionan). La respuesta se muestra en verde o en rojo con una cuenta regresiva de 3 segundos y luego la ventana se cierra.

Cada acción también se emite en `window` como evento `gesture-control`. Con `drivePage: false` recibes las acciones sin que se haga clic ni scroll en nada — por ejemplo, para controlar un canvas, un juego o una presentación:

```ts
startGestureControl({ drivePage: false, onAction: (a) => a.type === 'click' && siguienteDiapositiva() });
```

### React

```tsx
import { useGestureControl } from 'gesture-control-web/react';

function ManosLibres() {
  const { toggle, active, loading, error } = useGestureControl();
  return <button onClick={toggle} disabled={loading}>{active ? 'Detener' : '✋ Manos libres'}</button>;
}
```

### Solo la lógica de gestos

`GestureEngine` convierte los puntos de la mano en acciones y no depende del DOM, así que puedes darle puntos de cualquier fuente (MediaPipe en un worker, datos grabados, tests):

```ts
import { GestureEngine } from 'gesture-control-web';

const engine = new GestureEngine({ viewport: () => ({ width: 1920, height: 1080 }) });
const acciones = engine.update(puntos /* 21 puntos, 0..1 */, performance.now());
```

## Opciones

| Opción | Por defecto | |
|---|---|---|
| `preview` | `'small'` | vista de la cámara en espejo con las manos detectadas: `'small'`, `'large'`, `'none'` |
| `previewTarget` | — | elemento o selector donde poner la cámara, en vez de flotante |
| `hud` | `true` | aviso grande por cada gesto reconocido |
| `numHands` | `2` | `2` activa el zoom con dos manos; `1` es un poco más liviano |
| `lang` | idioma de la página | `es`, `en`, `pt` para los avisos |
| `margin` | `0.15` | ignora esta fracción del cuadro de la cámara en cada lado, para llegar fácil a las esquinas |
| `clickMaxMs` / `dragMinPx` | `450` / `28` | cuándo un pellizco se vuelve arrastre |
| `scrollSpeed` | `1.1` | multiplicador del scroll con el puño |
| `fistHoldMs` | `150` | el puño debe estar quieto este tiempo antes de desplazar |
| `gestureHoldMs` | `350` | cuánto sostener 👍 👎 ✌️ 🤘 🤙 |
| `swipeDistance` / `swipeMs` | `0.18` / `400` | pasar página mueve la palma el 18 % del ancho de la cámara en 400 ms |
| `pinchPress` / `pinchRelease` | `0.3` / `0.45` | umbrales del pellizco relativos al tamaño de la mano (la histéresis evita parpadeos) |
| `smoothing` | `{ minCutoff: 1.2, beta: 0.02 }` | ajuste del [filtro One Euro](https://gery.casiez.net/1euro/) |
| `modelUrl` / `wasmUrl` | Google / jsDelivr | alójalos tú para uso sin internet o con CSP estricta |
| `delegate` | `GPU` | pasa a `CPU` automáticamente si hace falta |

## Cómo funciona

1. MediaPipe Hand Landmarker entrega 21 puntos por cuadro.
2. Las poses se clasifican según qué dedos están extendidos y hacia dónde apunta el pulgar, en proporción al tamaño de la mano, así que la distancia a la cámara no importa.
3. El cursor sigue el nudillo del índice (más estable que la punta al pellizcar), en espejo, tomando solo la zona central del cuadro y suavizado con un filtro One Euro.
4. Al pellizcar, el cursor se congela para ganar precisión; si sueltas rápido, hace clic donde pellizcaste.
5. Los clics, arrastres y el hover son eventos sintéticos `pointer*` / `mouse*` más `element.click()` y el foco (también dentro de web components).
6. Las poses sostenidas se disparan una vez; si las dos manos pellizcan, pasa a zoom y nunca hace clic.
7. El pellizco se reconoce porque el índice se queda adelante tocando el pulgar, así que doblar los otros dedos nunca lo convierte en puño (scroll).
8. Pasar página sigue el centro de la palma (no los dedos, que se ven borrosos al moverse rápido) e ignora la mano cuando regresa.

### Limitaciones

- Los navegadores ignoran los eventos sintéticos en algunos **controles nativos**: `<input type="range">` no se desliza y `<select>` no se abre. Botones, enlaces, casillas, campos de texto y controles propios (basados en pointer events) sí funcionan.
- El drag and drop nativo de HTML5 (`draggable="true"`) ignora los eventos sintéticos: usa uno basado en pointer events, como la mayoría de librerías y el kanban del demo.
- La buena luz ayuda; mantén las manos a medio metro de la cámara.

## Licencia

[MIT](LICENSE) © Juan Sebastian Nieto
