import { OneEuroFilter, mapToViewport } from './filter';
import { INDEX_MCP, PinchDetector, classifyPose, type Hand, type Pose } from './gestures';

/** What the engine asks the page to do. Coordinates are viewport pixels. */
export type GestureAction =
  | { type: 'hand-found' }
  | { type: 'hand-lost' }
  | { type: 'move'; x: number; y: number; pose: Pose }
  | { type: 'press'; x: number; y: number }
  | { type: 'click'; x: number; y: number }
  | { type: 'drag-start'; x: number; y: number }
  | { type: 'drag-move'; x: number; y: number }
  | { type: 'drag-end'; x: number; y: number }
  | { type: 'scroll'; dx: number; dy: number }
  | { type: 'pause' }
  | { type: 'resume' };

export interface EngineOptions {
  /** Viewport size, read every frame. */
  viewport: () => { width: number; height: number };
  /** Mirror horizontally like a selfie camera. Default `true`. */
  mirror?: boolean;
  /** Ignore this fraction of the camera frame on each side, so corners are easy to reach. Default 0.15. */
  margin?: number;
  /** A pinch shorter than this (ms) is a click; longer is a drag. Default 450. */
  clickMaxMs?: number;
  /** Moving more than this (px) while pinching starts a drag. Default 28. */
  dragMinPx?: number;
  /** Hold the ✌️ pose this long (ms) to pause / resume. Default 800. */
  pauseHoldMs?: number;
  /** Scroll speed multiplier for the ✊ grab-and-move gesture. Default 1.6. */
  scrollSpeed?: number;
  /** Pinch thresholds relative to hand size. Defaults 0.3 / 0.45. */
  pinchPress?: number;
  pinchRelease?: number;
  /** One Euro filter tuning. */
  smoothing?: { minCutoff?: number; beta?: number };
}

/**
 * Turns hand landmarks (one hand per frame) into cursor actions:
 *
 * - move the hand → `move`
 * - pinch thumb + index → `click` (quick) or `drag-start` / `drag-move` / `drag-end` (hold or move)
 * - close the fist and move it up/down → `scroll` (grab the page)
 * - hold ✌️ → `pause` / `resume`
 */
export class GestureEngine {
  private readonly o: Required<Omit<EngineOptions, 'smoothing'>>;
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;
  private readonly pinch: PinchDetector;
  private hadHand = false;
  private paused = false;
  private peaceSince: number | null = null;
  private peaceFired = false;
  private pressAt: { x: number; y: number; t: number } | null = null;
  private dragging = false;
  private lastFist: { x: number; y: number } | null = null;
  private cursor = { x: 0, y: 0 };

  constructor(options: EngineOptions) {
    this.o = {
      mirror: true,
      margin: 0.15,
      clickMaxMs: 450,
      dragMinPx: 28,
      pauseHoldMs: 800,
      scrollSpeed: 1.6,
      pinchPress: 0.3,
      pinchRelease: 0.45,
      ...options,
    };
    const s = options.smoothing ?? {};
    this.fx = new OneEuroFilter(s.minCutoff, s.beta);
    this.fy = new OneEuroFilter(s.minCutoff, s.beta);
    this.pinch = new PinchDetector(this.o.pinchPress, this.o.pinchRelease);
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** Current cursor position (viewport px). */
  get position(): { x: number; y: number } {
    return { ...this.cursor };
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Feeds one frame. `hand` is null when no hand is visible. `t` in ms. */
  update(hand: Hand | null, t: number): GestureAction[] {
    const out: GestureAction[] = [];

    if (!hand) {
      if (this.hadHand) {
        if (this.pinch.active && this.dragging) out.push({ type: 'drag-end', ...this.cursor });
        this.pinch.update(null);
        this.resetHandState();
        out.push({ type: 'hand-lost' });
      }
      return out;
    }
    if (!this.hadHand) {
      this.hadHand = true;
      out.push({ type: 'hand-found' });
    }

    const pose = classifyPose(hand);
    const raw = mapToViewport(hand[INDEX_MCP]!, this.o.viewport(), { mirror: this.o.mirror, margin: this.o.margin });
    this.cursor = { x: this.fx.filter(raw.x, t), y: this.fy.filter(raw.y, t) };

    // ✌️ held → pause / resume
    if (pose === 'peace' && !this.pinch.active) {
      this.peaceSince ??= t;
      if (!this.peaceFired && t - this.peaceSince >= this.o.pauseHoldMs) {
        this.peaceFired = true;
        this.paused = !this.paused;
        out.push({ type: this.paused ? 'pause' : 'resume' });
      }
    } else {
      this.peaceSince = null;
      this.peaceFired = false;
    }

    if (this.paused) {
      out.push({ type: 'move', ...this.cursor, pose });
      return out;
    }

    // ✊ grab and move → scroll (a fist also brings the thumb close to the index: never a pinch)
    if (pose === 'fist' && !this.pinch.active) {
      if (this.lastFist) {
        const dy = (this.lastFist.y - this.cursor.y) * this.o.scrollSpeed;
        const dx = (this.lastFist.x - this.cursor.x) * this.o.scrollSpeed;
        if (Math.abs(dy) >= 1 || Math.abs(dx) >= 1) out.push({ type: 'scroll', dx: dx, dy: dy });
      }
      this.lastFist = { ...this.cursor };
      return out;
    }
    this.lastFist = null;

    const ev = this.pinch.update(hand);
    if (ev === 'down') {
      this.pressAt = { ...this.cursor, t: t };
      this.dragging = false;
      out.push({ type: 'press', x: this.cursor.x, y: this.cursor.y });
      return out;
    }
    if (ev === 'up' && this.pressAt) {
      if (this.dragging) out.push({ type: 'drag-end', ...this.cursor });
      else out.push({ type: 'click', x: this.pressAt.x, y: this.pressAt.y });
      this.pressAt = null;
      this.dragging = false;
      out.push({ type: 'move', ...this.cursor, pose });
      return out;
    }
    if (this.pinch.active && this.pressAt) {
      const moved = Math.hypot(this.cursor.x - this.pressAt.x, this.cursor.y - this.pressAt.y);
      if (!this.dragging && (moved > this.o.dragMinPx || t - this.pressAt.t > this.o.clickMaxMs)) {
        this.dragging = true;
        out.push({ type: 'drag-start', x: this.pressAt.x, y: this.pressAt.y });
      }
      // While a click may still happen the cursor stays put, for precision.
      if (this.dragging) out.push({ type: 'drag-move', ...this.cursor });
      return out;
    }

    out.push({ type: 'move', ...this.cursor, pose });
    return out;
  }

  private resetHandState(): void {
    this.hadHand = false;
    this.pressAt = null;
    this.dragging = false;
    this.lastFist = null;
    this.peaceSince = null;
    this.peaceFired = false;
    this.fx.reset();
    this.fy.reset();
  }
}
