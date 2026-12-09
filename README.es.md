# gesture-control-web

[![CI](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml/badge.svg)](https://github.com/jsebastian696/gesture-control-web/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/gesture-control-web.svg)](https://www.npmjs.com/package/gesture-control-web)
[![licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

**Controla cualquier página web con la mano** frente a la cámara, sin mouse y sin tocar la pantalla.
El reconocimiento de manos corre en el navegador con [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker); el video nunca sale del equipo.

**▶ Demo en vivo: [Español](https://jsebastian696.github.io/gesture-control-web/?lang=es) · [English](https://jsebastian696.github.io/gesture-control-web/?lang=en)** · [Read in English](README.md)

| Gesto | Acción |
|---|---|
| ✋ mover la mano | mueve el cursor (el hover también funciona) |
| 🤏 juntar pulgar e índice | clic · mantén o mueve mientras pellizcas para **arrastrar** |
| ✊ cerrar el puño y moverlo | **desplazarse** — como agarrar la página (también cajas con scroll) |
| ✌️ sostener un segundo | pausar / reanudar |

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

Eso es todo: un botón (y **Alt+G**) prende y apaga el cursor. El script pesa ~19 KB. MediaPipe (motor WASM de ~15 MB, comprimido al descargarse) y el modelo de manos (~8 MB) se descargan solo cuando se activa, y el navegador los guarda en caché.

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
| `no-preview` | oculta la vista previa pequeña de la cámara   | visible            |
| `accent`     | color del cursor                              | `#2dc8ff`          |

Eventos: `gesture-control-start`, `gesture-control-stop`, `gesture-control-error` (`detail.code`, `detail.message`).
Personalízalo con `--gesture-button-bg`, `--gesture-button-color`, `--gesture-button-active`, `--gesture-preview-width` o `::part(button)`.

Con un bundler: `import 'gesture-control-web/element';`

### JavaScript

```ts
import { startGestureControl } from 'gesture-control-web';

const cursor = await startGestureControl({
  preview: true,
  onAction: (a) => console.log(a.type), // move, click, drag-start, scroll, pause…
});
// después
cursor.stop();
```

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
| `preview` | `true` | vista de cámara pequeña y en espejo con la mano detectada |
| `margin` | `0.15` | ignora esta fracción del cuadro de la cámara en cada lado, para llegar fácil a las esquinas |
| `clickMaxMs` / `dragMinPx` | `450` / `28` | cuándo un pellizco se vuelve arrastre |
| `scrollSpeed` | `1.6` | multiplicador del scroll con el puño |
| `pauseHoldMs` | `800` | cuánto sostener ✌️ |
| `pinchPress` / `pinchRelease` | `0.3` / `0.45` | umbrales del pellizco relativos al tamaño de la mano (la histéresis evita parpadeos) |
| `smoothing` | `{ minCutoff: 1.2, beta: 0.02 }` | ajuste del [filtro One Euro](https://gery.casiez.net/1euro/) |
| `modelUrl` / `wasmUrl` | Google / jsDelivr | alójalos tú para uso sin internet o con CSP estricta |
| `delegate` | `GPU` | pasa a `CPU` automáticamente si hace falta |

## Cómo funciona

1. MediaPipe Hand Landmarker entrega 21 puntos por cuadro.
2. Las poses se clasifican según qué dedos están extendidos, medido en proporción al tamaño de la mano, así que la distancia a la cámara no importa.
3. El cursor sigue el nudillo del índice (más estable que la punta al pellizcar), en espejo, tomando solo la zona central del cuadro y suavizado con un filtro One Euro.
4. Al pellizcar, el cursor se congela para ganar precisión; si sueltas rápido, hace clic donde pellizcaste.
5. Los clics, arrastres y el hover son eventos sintéticos `pointer*` / `mouse*` más `element.click()` y el foco.

### Limitaciones

- Los navegadores ignoran los eventos sintéticos en algunos **controles nativos**: `<input type="range">` no se desliza y `<select>` no se abre. Botones, enlaces, casillas, campos de texto y controles propios (basados en pointer events) sí funcionan.
- Una mano a la vez. La buena luz ayuda.

## Licencia

[MIT](LICENSE) © Juan Sebastian Nieto
