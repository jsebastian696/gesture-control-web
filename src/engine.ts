import { OneEuroFilter, mapToViewport } from './filter';
import { INDEX_MCP, INDEX_TIP, THUMB_TIP, PinchDetector, classifyPose, pinchRatio, type Hand, type Pose } from './gestures';

/** Named gestures the engine reports with a `gesture` action. */
export type GestureName =
  | 'thumbs-up'
  | 'thumbs-down'
  | 'peace'
  | 'rock'
  | 'call'
  | 'swipe-left'
  | 'swipe-right';

/** Poses that fire a `gesture` action when held. */
export const HOLD_GESTURES: readonly Pose[] = ['thumbs-up', 'thumbs-down', 'peace', 'rock', 'call'];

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
  | { type: 'gesture'; name: GestureName; x: number; y: number }
  | { type: 'zoom-start'; x: number; y: number }
  | { type: 'zoom'; scale: number; x: number; y: number }
  | { type: 'zoom-end'; scale: number; x: number; y: number };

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
  /** Hold 👍 👎 ✌️ 🤘 🤙 this long (ms) to fire the gesture (once per hold). Default 350. */
  gestureHoldMs?: number;
  /** A page turn must move the palm this fraction of the camera width… Default 0.18. */
  swipeDistance?: number;
  /** …within this time (ms). Default 350. */
  swipeMs?: number;
  /** Scroll speed multiplier for the ✊ grab-and-move gesture. Default 1.1. */
  scrollSpeed?: number;
  /** A fist must be held this long (ms) before it scrolls, so pinching never scrolls by mistake. Default 150. */
  fistHoldMs?: number;
  /** Pinch thresholds relative to hand size. Defaults 0.3 / 0.45. */
  pinchPress?: number;
  pinchRelease?: number;
  /** One Euro filter tuning. */
  smoothing?: { minCutoff?: number; beta?: number };
}

/**
 * Turns hand landmarks (one hand per frame) into actions:
 *
 * - move the hand → `move`
 * - pinch thumb + index → `click` (quick) or `drag-start` / `drag-move` / `drag-end`
 * - close the fist and move it → `scroll` (grab the page)
 * - hold 👍 👎 ✌️ 🤘 🤙 → `gesture` (once per hold)
 * - a quick sideways sweep of the palm, like turning a page → `gesture` `swipe-left` / `swipe-right`
 * - pinch with both hands and spread / close them → `zoom-start` / `zoom` / `zoom-end`
 */
export class GestureEngine {
  private readonly o: Required<Omit<EngineOptions, 'smoothing'>>;
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;
  private readonly pinch: PinchDetector;
  private hadHand = false;
  private paused = false;
  private hold: { pose: Pose; since: number; fired: boolean } | null = null;
  private trail: Array<{ t: number; x: number; y: number }> = [];
  private lastSwipe: { t: number; dir: 'swipe-left' | 'swipe-right' } | null = null;
  private pressAt: { x: number; y: number; t: number } | null = null;
  private dragging = false;
  private lastFist: { x: number; y: number } | null = null;
  private fistSince: number | null = null;
  private cursor = { x: 0, y: 0 };
  private zoom: { startDist: number; scale: number; x: number; y: number } | null = null;
  /** After a zoom, a hand that is still pinching must open before it can click again. */
  private waitRelease = false;
  private lastRaw: { x: number; y: number } | null = null;

  constructor(options: EngineOptions) {
    this.o = {
      mirror: true,
      margin: 0.15,
      clickMaxMs: 450,
      dragMinPx: 28,
      gestureHoldMs: 350,
      swipeDistance: 0.18,
      swipeMs: 400,
      scrollSpeed: 1.1,
      fistHoldMs: 150,
      pinchPress: 0.3,
      pinchRelease: 0.45,
      ...options,
    };
    const s = options.smoothing ?? {};
    this.fx = new OneEuroFilter(s.minCutoff, s.beta);
    this.fy = new OneEuroFilter(s.minCutoff, s.beta);
    this.pinch = new PinchDetector(this.o.pinchPress, this.o.pinchRelease);
  }

  /** Paused: the cursor still moves and gestures are still reported, but nothing is clicked, dragged or scrolled. */
  get isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Current cursor position (viewport px). */
  get position(): { x: number; y: number } {
    return { ...this.cursor };
  }

  /**
   * Feeds one frame: the visible hands (one `Hand`, an array of hands, or null). `t` in ms.
   * With two hands, both pinching → zoom; otherwise the hand nearest to the cursor drives it.
   */
  update(input: Hand | readonly Hand[] | null, t: number): GestureAction[] {
    const out: GestureAction[] = [];
    const hands = toHands(input);
    const vp = this.o.viewport();

    // Two hands pinching → zoom
    if (hands.length >= 2 && this.updateZoom(hands[0]!, hands[1]!, vp, out)) {
      if (!this.hadHand) {
        this.hadHand = true;
        out.unshift({ type: 'hand-found' });
      }
      return out;
    }
    if (this.zoom) {
      out.push({ type: 'zoom-end', scale: this.zoom.scale, x: this.zoom.x, y: this.zoom.y });
      this.zoom = null;
      this.waitRelease = true;
    }
    const hand = this.pickPrimary(hands, vp);

    if (!hand) {
      if (this.hadHand) {
        this.zoom = null;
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
    const raw = mapToViewport(hand[INDEX_MCP]!, vp, { mirror: this.o.mirror, margin: this.o.margin });
    this.lastRaw = raw;
    this.cursor = { x: this.fx.filter(raw.x, t), y: this.fy.filter(raw.y, t) };

    // Held poses → named gestures (never in the middle of a pinch)
    if (HOLD_GESTURES.includes(pose) && !this.pinch.active) {
      if (!this.hold || this.hold.pose !== pose) this.hold = { pose: pose, since: t, fired: false };
      if (!this.hold.fired && t - this.hold.since >= this.o.gestureHoldMs) {
        this.hold.fired = true;
        out.push({ type: 'gesture', name: pose as GestureName, ...this.cursor });
      }
    } else {
      this.hold = null;
    }

    // Page turn: a quick sideways sweep of the palm (any pose but a fist or a pinch).
    const swipe = this.detectSwipe(hand, pose, t);
    if (swipe) out.push({ type: 'gesture', name: swipe, ...this.cursor });

    if (this.paused) {
      out.push({ type: 'move', ...this.cursor, pose: pose });
      return out;
    }

    // ✊ grab and move → scroll, only once the fist has been steady for a moment
    // (a pinch never scrolls: it is its own pose, and an active pinch blocks this).
    if (pose === 'fist' && !this.pinch.active) {
      this.fistSince ??= t;
      if (t - this.fistSince >= this.o.fistHoldMs) {
        if (this.lastFist) {
          const dy = (this.lastFist.y - this.cursor.y) * this.o.scrollSpeed;
          const dx = (this.lastFist.x - this.cursor.x) * this.o.scrollSpeed;
          if (Math.abs(dy) >= 1 || Math.abs(dx) >= 1) out.push({ type: 'scroll', dx: dx, dy: dy });
        }
        this.lastFist = { ...this.cursor };
      }
      return out;
    }
    this.fistSince = null;
    this.lastFist = null;

    // After a zoom, wait until the hand opens before pinching again (no stray click).
    if (this.waitRelease) {
      if (pinchRatio(hand) > this.o.pinchRelease) this.waitRelease = false;
      out.push({ type: 'move', ...this.cursor, pose: pose });
      return out;
    }

    // Thumbs and the other held poses never pinch.
    const ev = HOLD_GESTURES.includes(pose) && !this.pinch.active ? null : this.pinch.update(hand);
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
      out.push({ type: 'move', ...this.cursor, pose: pose });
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

    out.push({ type: 'move', ...this.cursor, pose: pose });
    return out;
  }

  /** Handles the two-hand zoom. Returns true while zooming (the frame is consumed). */
  private updateZoom(a: Hand, b: Hand, vp: { width: number; height: number }, out: GestureAction[]): boolean {
    const ra = pinchRatio(a);
    const rb = pinchRatio(b);
    const pinching = this.zoom ? ra < this.o.pinchRelease && rb < this.o.pinchRelease : ra < this.o.pinchPress && rb < this.o.pinchPress;
    if (!pinching) return false;
    const opts = { mirror: this.o.mirror, margin: this.o.margin };
    const pa = mapToViewport(midpoint(a[THUMB_TIP]!, a[INDEX_TIP]!), vp, opts);
    const pb = mapToViewport(midpoint(b[THUMB_TIP]!, b[INDEX_TIP]!), vp, opts);
    const dist = Math.max(1, Math.hypot(pa.x - pb.x, pa.y - pb.y));
    const x = (pa.x + pb.x) / 2;
    const y = (pa.y + pb.y) / 2;
    if (!this.zoom) {
      // A one-hand pinch in progress becomes part of the zoom: never a click.
      if (this.pressAt && this.dragging) out.push({ type: 'drag-end', ...this.cursor });
      this.pressAt = null;
      this.dragging = false;
      this.pinch.update(null);
      this.hold = null;
      this.trail = [];
      this.zoom = { startDist: dist, scale: 1, x: x, y: y };
      out.push({ type: 'zoom-start', x: x, y: y });
      return true;
    }
    const scale = dist / this.zoom.startDist;
    if (Math.abs(scale - this.zoom.scale) > 0.005) {
      this.zoom.scale = scale;
      this.zoom.x = x;
      this.zoom.y = y;
      out.push({ type: 'zoom', scale: scale, x: x, y: y });
    }
    return true;
  }

  /**
   * Page turn. Tracks the palm centre in camera coordinates (not clamped to the
   * screen), tolerates the pose flickering while the hand moves fast, and
   * ignores the hand coming back right after a turn.
   */
  private detectSwipe(hand: Hand, pose: Pose, t: number): 'swipe-left' | 'swipe-right' | null {
    if (pose === 'fist' || this.pinch.active) {
      this.trail = [];
      return null;
    }
    const w = hand[0]!;
    const i = hand[INDEX_MCP]!;
    const p = hand[17]!;
    const cx = (w.x + i.x + p.x) / 3;
    const x = this.o.mirror ? 1 - cx : cx;
    const y = (w.y + i.y + p.y) / 3;
    this.trail.push({ t: t, x: x, y: y });
    while (this.trail.length > 1 && t - this.trail[0]!.t > this.o.swipeMs) this.trail.shift();

    // Largest horizontal travel inside the window, from the extreme opposite to where the hand is now.
    let best: { dx: number; dy: number } | null = null;
    for (const q of this.trail) {
      const dx = x - q.x;
      if (!best || Math.abs(dx) > Math.abs(best.dx)) best = { dx: dx, dy: y - q.y };
    }
    if (!best || Math.abs(best.dx) < this.o.swipeDistance || Math.abs(best.dy) > Math.abs(best.dx) * 0.7) return null;

    const dir = best.dx > 0 ? 'swipe-right' : 'swipe-left';
    const last = this.lastSwipe;
    if (last) {
      const since = t - last.t;
      // Same direction again: short cooldown. Opposite: that's the hand coming back — wait longer.
      if (since < (last.dir === dir ? 600 : 1100)) return null;
    }
    this.lastSwipe = { t: t, dir: dir };
    this.trail = [];
    return dir;
  }

  /** With several hands, follow the one closest to where the cursor was. */
  private pickPrimary(hands: Hand[], vp: { width: number; height: number }): Hand | null {
    if (hands.length <= 1 || !this.lastRaw) return hands[0] ?? null;
    let best = hands[0]!;
    let bestD = Infinity;
    for (const h of hands) {
      const p = mapToViewport(h[INDEX_MCP]!, vp, { mirror: this.o.mirror, margin: this.o.margin });
      const d = Math.hypot(p.x - this.lastRaw.x, p.y - this.lastRaw.y);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  private resetHandState(): void {
    this.hadHand = false;
    this.pressAt = null;
    this.dragging = false;
    this.lastFist = null;
    this.fistSince = null;
    this.hold = null;
    this.trail = [];
    this.lastRaw = null;
    this.waitRelease = false;
    this.fx.reset();
    this.fy.reset();
  }
}

function midpoint(a: { x: number; y: number }, b: { x: number; y: number }) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function toHands(input: Hand | readonly Hand[] | null): Hand[] {
  if (!input || input.length === 0) return [];
  const first = input[0] as unknown;
  if (first && typeof first === 'object' && 'x' in (first as object)) return [input as Hand];
  return [...(input as readonly Hand[])];
}
