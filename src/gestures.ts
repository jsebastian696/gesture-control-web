/**
 * Hand pose helpers over MediaPipe's 21 hand landmarks (normalized 0..1).
 * Pure functions, no DOM: easy to test with synthetic hands.
 *
 * Landmark indexes: 0 wrist · thumb 1-4 · index 5-8 · middle 9-12 · ring 13-16 · pinky 17-20
 * (for each finger: MCP, PIP, DIP, TIP; for the thumb: CMC, MCP, IP, TIP).
 */

export interface Point {
  x: number;
  y: number;
  z?: number;
}
export type Hand = readonly Point[];

export const WRIST = 0;
export const THUMB_MCP = 2;
export const THUMB_IP = 3;
export const THUMB_TIP = 4;
export const INDEX_MCP = 5;
export const INDEX_TIP = 8;
export const MIDDLE_MCP = 9;

const FINGERS = {
  index: { pip: 6, tip: 8 },
  middle: { pip: 10, tip: 12 },
  ring: { pip: 14, tip: 16 },
  pinky: { pip: 18, tip: 20 },
} as const;
export type Finger = keyof typeof FINGERS;

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Size of the hand on screen (wrist → middle knuckle). Used to make thresholds distance-independent. */
export function handScale(hand: Hand): number {
  return distance(hand[WRIST]!, hand[MIDDLE_MCP]!) || 1e-6;
}

/** A finger is extended when its tip is clearly farther from the wrist than its middle joint. */
export function isExtended(hand: Hand, finger: Finger): boolean {
  const { pip, tip } = FINGERS[finger];
  const wrist = hand[WRIST]!;
  return distance(wrist, hand[tip]!) > distance(wrist, hand[pip]!) * 1.1;
}

/** Thumb-tip to index-tip distance relative to hand size. Small = pinching. */
export function pinchRatio(hand: Hand): number {
  return distance(hand[THUMB_TIP]!, hand[INDEX_TIP]!) / handScale(hand);
}

export type Pose =
  | 'pinch' // 🤏 thumb and index touching, index not folded (other fingers may be curled)
  | 'open' // ✋ all fingers out
  | 'fist' // ✊
  | 'point' // ☝️ index only
  | 'peace' // ✌️ index + middle
  | 'thumbs-up' // 👍
  | 'thumbs-down' // 👎
  | 'rock' // 🤘 index + pinky
  | 'call' // 🤙 thumb + pinky
  | 'other';

export type Thumb = 'up' | 'down' | 'side' | 'folded';

/**
 * Where the thumb points. "Folded" when its tip stays close to the palm, as in a fist;
 * otherwise up / down / side from the knuckle-to-tip direction.
 */
export function thumbDirection(hand: Hand): Thumb {
  const scale = handScale(hand);
  const tip = hand[THUMB_TIP]!;
  const out =
    distance(tip, hand[INDEX_MCP]!) / scale > 0.75 &&
    distance(tip, hand[WRIST]!) > distance(hand[THUMB_IP]!, hand[WRIST]!);
  if (!out) return 'folded';
  const base = hand[THUMB_MCP]!;
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const len = Math.hypot(dx, dy) || 1e-6;
  if (dy / len < -0.6) return 'up'; // image y grows downwards
  if (dy / len > 0.6) return 'down';
  return 'side';
}

/**
 * How far the index fingertip is from its knuckle, relative to hand size.
 * ~1 straight, ~0.5 bent forward (as in a pinch), ~0.2 folded into the palm (fist).
 */
export function indexReach(hand: Hand): number {
  return distance(hand[INDEX_TIP]!, hand[INDEX_MCP]!) / handScale(hand);
}

/**
 * A pinch: thumb and index tips touching while the index stays forward. People
 * curl the other fingers when they pinch, which used to look like a fist.
 */
export function isPinchPose(hand: Hand, threshold = 0.35): boolean {
  return pinchRatio(hand) < threshold && indexReach(hand) > 0.4;
}

/** Coarse pose from which fingers are extended and where the thumb points. */
export function classifyPose(hand: Hand): Pose {
  if (isPinchPose(hand)) return 'pinch';
  const idx = isExtended(hand, 'index');
  const mid = isExtended(hand, 'middle');
  const ring = isExtended(hand, 'ring');
  const pinky = isExtended(hand, 'pinky');
  const count = [idx, mid, ring, pinky].filter(Boolean).length;
  if (count === 0) {
    const thumb = thumbDirection(hand);
    if (thumb === 'up') return 'thumbs-up';
    if (thumb === 'down') return 'thumbs-down';
    return 'fist';
  }
  if (count === 4) return 'open';
  if (idx && !mid && !ring && !pinky) return 'point';
  if (idx && mid && !ring && !pinky) return 'peace';
  if (idx && pinky && !mid && !ring) return 'rock';
  if (pinky && !idx && !mid && !ring && thumbDirection(hand) !== 'folded') return 'call';
  return 'other';
}

/**
 * Pinch detector with hysteresis: it needs a tighter pinch to start than to
 * keep going, so a pinch does not flicker on and off at the threshold.
 */
export class PinchDetector {
  private pinching = false;
  constructor(
    private readonly press = 0.3,
    private readonly release = 0.45,
  ) {}

  /** Feeds one frame; returns `down`/`up` on transitions, otherwise `null`. */
  update(hand: Hand | null): 'down' | 'up' | null {
    if (!hand) {
      if (this.pinching) {
        this.pinching = false;
        return 'up';
      }
      return null;
    }
    const r = pinchRatio(hand);
    if (!this.pinching && r < this.press) {
      this.pinching = true;
      return 'down';
    }
    if (this.pinching && r > this.release) {
      this.pinching = false;
      return 'up';
    }
    return null;
  }

  get active(): boolean {
    return this.pinching;
  }
}
