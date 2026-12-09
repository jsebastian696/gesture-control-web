import { PageDriver, Overlay, type PreviewSize } from './dom';
import { GESTURE_EMOJI, messagesFor } from './messages';
import { GestureEngine, type EngineOptions, type GestureAction } from './engine';
import type { Hand } from './gestures';

/** The exact `@mediapipe/tasks-vision` version in package.json: the WASM runtime must match the JS bindings. */
export const MEDIAPIPE_VERSION = '1.3.0';

export const DEFAULT_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export const DEFAULT_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;

export type GestureControlErrorCode =
  | 'unsupported'
  | 'insecure-context'
  | 'not-allowed' // the user just clicked "Block" in the browser prompt
  | 'blocked' // the site was blocked before: the browser no longer asks
  | 'blocked-by-system' // the OS (Windows/macOS privacy settings) denies the camera to the browser
  | 'not-found'
  | 'in-use'
  | 'model-load-failed'
  | 'unknown';

export class GestureControlError extends Error {
  readonly code: GestureControlErrorCode;
  constructor(code: GestureControlErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'GestureControlError';
    this.code = code;
  }
}

export function normalizeCameraError(e: unknown): GestureControlErrorCode {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'insecure-context';
  const name = e && typeof e === 'object' && 'name' in e ? String((e as { name: unknown }).name) : '';
  const message = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    // Chrome: "Permission denied by system" when the OS blocks the camera.
    return /system/i.test(message) ? 'blocked-by-system' : 'not-allowed';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'not-found';
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'in-use';
  return 'unknown';
}

/**
 * Camera permission for this site, when the browser can tell:
 * `granted`, `denied` (blocked: no prompt will show), `prompt`, or `unknown`.
 */
export async function cameraPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> {
  try {
    const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
    return status.state;
  } catch {
    return 'unknown';
  }
}

export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface GestureControlOptions extends Omit<Partial<EngineOptions>, 'viewport'> {
  /**
   * Mirrored camera view with the tracked hand: `small` (default), `large`
   * (great for recording a demo) or `none`. `true` / `false` work too.
   */
  preview?: boolean | PreviewSize;
  /**
   * Put the camera view inside this element (or CSS selector) instead of
   * floating in a corner — e.g. a sidebar. It fills the element's width.
   */
  previewTarget?: HTMLElement | string | null;
  /** Show a big "👍 Thumbs up" notice when a gesture is recognized. Default `true`. */
  hud?: boolean;
  /** Language of the notices: `es`, `en`, `pt`. Default: the page language. */
  lang?: string;
  /** Hands to track. `2` (default) enables the two-hand zoom; `1` is a bit lighter. */
  numHands?: 1 | 2;
  /** Cursor color. Default `#2dc8ff`. */
  accentColor?: string;
  /** z-index of the cursor and preview. Default 2147483000. */
  zIndex?: number;
  /** URL of `hand_landmarker.task`. Self-host it for offline use. */
  modelUrl?: string;
  /** Base URL of the MediaPipe WASM files. */
  wasmUrl?: string;
  /** `GPU` (default, falls back to CPU) or `CPU`. */
  delegate?: 'GPU' | 'CPU';
  /** Let the cursor click and scroll the page. `false` = only emit actions. Default `true`. */
  drivePage?: boolean;
  /** Every action the engine produces. */
  onAction?: (action: GestureAction) => void;
}

export interface GestureControl {
  stop(): void;
  /** Change the camera view while running: `small`, `large` or `none`. */
  setPreview(size: PreviewSize): void;
  pause(): void;
  resume(): void;
  readonly paused: boolean;
  readonly running: boolean;
}

interface Landmarker {
  detectForVideo(video: HTMLVideoElement, t: number): { landmarks: Hand[] };
  close(): void;
}

// Replaced at build time: true only in the <script> (IIFE) build.
declare const __GLOBAL_BUILD__: boolean;

type Vision = typeof import('@mediapipe/tasks-vision');

async function importVision(): Promise<Vision> {
  if (__GLOBAL_BUILD__) {
    // The <script> build loads MediaPipe from the CDN instead of bundling ~1 MB of JS.
    const url = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
    return (await import(/* @vite-ignore */ url)) as Vision;
  }
  return await import('@mediapipe/tasks-vision');
}

async function loadLandmarker(o: GestureControlOptions): Promise<Landmarker> {
  const { FilesetResolver, HandLandmarker } = await importVision();
  const files = await FilesetResolver.forVisionTasks(o.wasmUrl ?? DEFAULT_WASM);
  const create = (delegate: 'GPU' | 'CPU') =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: o.modelUrl ?? DEFAULT_MODEL, delegate: delegate },
      runningMode: 'VIDEO',
      numHands: o.numHands ?? 2,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
  try {
    return (await create(o.delegate ?? 'GPU')) as unknown as Landmarker;
  } catch (e) {
    if (o.delegate === 'CPU') throw e;
    return (await create('CPU')) as unknown as Landmarker;
  }
}

let current: GestureControl | null = null;

function previewSize(p: GestureControlOptions['preview']): PreviewSize {
  if (p === false) return 'none';
  if (p === true || p === undefined) return 'small';
  return p;
}

/**
 * Opens the front camera and lets the user drive the page with one hand.
 * Only one gesture cursor runs at a time.
 *
 * ```ts
 * const cursor = await startGestureControl();
 * // later
 * cursor.stop();
 * ```
 *
 * @throws {GestureControlError}
 */
export async function startGestureControl(options: GestureControlOptions = {}): Promise<GestureControl> {
  current?.stop();
  if (!isCameraSupported()) {
    throw new GestureControlError(normalizeCameraError(null) === 'insecure-context' ? 'insecure-context' : 'unsupported');
  }

  // If the site is already blocked the browser fails silently, without a prompt:
  // tell the user how to unblock it instead of a generic "not allowed".
  const before = await cameraPermission();

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
  } catch (e) {
    const code = normalizeCameraError(e);
    throw new GestureControlError(code === 'not-allowed' && before === 'denied' ? 'blocked' : code);
  }

  let landmarker: Landmarker;
  try {
    landmarker = await loadLandmarker(options);
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw new GestureControlError('model-load-failed', e instanceof Error ? e.message : undefined);
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.srcObject = stream;
  await video.play().catch(() => undefined);

  const engine = new GestureEngine({
    ...options,
    viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
  });
  const overlay = new Overlay({
    accent: options.accentColor ?? '#2dc8ff',
    zIndex: options.zIndex ?? 2147483000,
    preview: previewSize(options.preview),
    video: video,
    previewTarget:
      typeof options.previewTarget === 'string'
        ? document.querySelector<HTMLElement>(options.previewTarget)
        : (options.previewTarget ?? null),
  });
  const msgs = messagesFor(options.lang ?? document.documentElement.lang ?? navigator.language);
  const labels = msgs.gestures;
  const zoomLabel = msgs.zoom;
  const driver = options.drivePage === false ? null : new PageDriver();

  let running = true;
  let raf = 0;
  let lastVideoTime = -1;

  const emit = (action: GestureAction) => {
    overlay.render(action, engine.isPaused);
    if (options.hud !== false) {
      if (action.type === 'gesture') overlay.showGesture(GESTURE_EMOJI[action.name], labels[action.name]);
      else if (action.type === 'zoom' || action.type === 'zoom-start') {
        const pct = Math.round((action.type === 'zoom' ? action.scale : 1) * 100);
        overlay.showGesture('🔍', `${zoomLabel} ${pct}%`);
      }
    }
    driver?.apply(action);
    try {
      options.onAction?.(action);
    } catch {
      /* never break the loop */
    }
    window.dispatchEvent(new CustomEvent('gesture-control', { detail: action }));
  };

  const loop = () => {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    const now = performance.now();
    let hands: Hand[] = [];
    try {
      hands = landmarker.detectForVideo(video, now).landmarks ?? [];
    } catch {
      return;
    }
    overlay.drawHand(hands);
    for (const action of engine.update(hands, now)) emit(action);
    overlay.setBadge(engine.isPaused ? '⏸' : hands.length === 2 ? '🙌' : hands.length ? '✋' : '…');
  };
  raf = requestAnimationFrame(loop);

  const controller: GestureControl = {
    get paused() {
      return engine.isPaused;
    },
    get running() {
      return running;
    },
    setPreview(size: PreviewSize) {
      overlay.setPreview(size);
    },
    pause() {
      engine.setPaused(true);
    },
    resume() {
      engine.setPaused(false);
    },
    stop() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
      driver?.leave();
      stream.getTracks().forEach((t) => t.stop());
      try {
        landmarker.close();
      } catch {
        /* ignore */
      }
      overlay.destroy();
      if (current === controller) current = null;
      window.dispatchEvent(new CustomEvent('gesture-control-stop'));
    },
  };
  current = controller;
  return controller;
}
