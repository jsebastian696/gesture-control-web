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

export type Pose = 'open' | 'fist' | 'point' | 'peace' | 'other';

/** Coarse pose from which fingers are extended (thumb ignored: it is unreliable from the front). */
export function classifyPose(hand: Hand): Pose {
  const idx = isExtended(hand, 'index');
  const mid = isExtended(hand, 'middle');
  const ring = isExtended(hand, 'ring');
  const pinky = isExtended(hand, 'pinky');
  const count = [idx, mid, ring, pinky].filter(Boolean).length;
  if (count === 0) return 'fist';
  if (count === 4) return 'open';
  if (idx && !mid && !ring && !pinky) return 'point';
  if (idx && mid && !ring && !pinky) return 'peace';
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
