import type { Hand, Point } from '../src/gestures';

/**
 * Builds a synthetic right hand facing the camera (normalized coordinates).
 * Wrist at the bottom, fingers pointing up. `at` moves the whole hand.
 */
export function makeHand(opts: {
  /** `bent`: curled forward towards the thumb, as in a pinch (not straight, not folded into the palm). */
  index?: boolean | 'bent';
  middle?: boolean;
  ring?: boolean;
  pinky?: boolean;
  pinch?: boolean;
  /** Where the thumb points. Default: folded on a fist, to the side otherwise. */
  thumb?: 'up' | 'side' | 'folded';
  at?: { x: number; y: number };
}): Hand {
  const ox = (opts.at?.x ?? 0.5) - 0.5;
  const oy = (opts.at?.y ?? 0.5) - 0.5;
  const p = (x: number, y: number): Point => ({ x: x + ox, y: y + oy, z: 0 });
  const pts: Point[] = new Array(21);
  pts[0] = p(0.5, 0.8); // wrist

  // Fingers: x position per finger, MCP at y=0.6
  const fingers: Array<[number, boolean | 'bent' | undefined, number]> = [
    [0.44, opts.index, 5],
    [0.5, opts.middle, 9],
    [0.56, opts.ring, 13],
    [0.61, opts.pinky, 17],
  ];
  for (const [x, extended, base] of fingers) {
    pts[base] = p(x, 0.6); // MCP
    pts[base + 1] = p(x, 0.5); // PIP
    if (base === 5 && opts.index === 'bent') {
      pts[base + 2] = p(x + 0.02, 0.47);
      pts[base + 3] = p(x + 0.03, 0.5); // tip forward, about as far from the wrist as the middle joint
    } else if (extended) {
      pts[base + 2] = p(x, 0.42);
      pts[base + 3] = p(x, 0.35); // tip far from the wrist
    } else {
      pts[base + 2] = p(x, 0.56);
      pts[base + 3] = p(x, 0.64); // tip folded back toward the palm
    }
  }

  // Thumb: touching the index tip on pinch; otherwise up, to the side or folded over the fingers.
  const indexTip = pts[8]!;
  const anyFinger = opts.index || opts.middle || opts.ring || opts.pinky;
  const thumb = opts.thumb ?? (anyFinger ? 'side' : 'folded');
  pts[1] = p(0.42, 0.75);
  pts[2] = p(0.37, 0.68);
  pts[3] = p(0.34, 0.6);
  if (opts.pinch) pts[4] = { x: indexTip.x + 0.01, y: indexTip.y + 0.01, z: 0 };
  else if (thumb === 'up') pts[4] = p(0.36, 0.38);
  else if (thumb === 'side') pts[4] = p(0.2, 0.62);
  else pts[4] = p(0.47, 0.6);
  return pts;
}

/** The same hand turned upside down (e.g. 👍 → 👎). */
export function upsideDown(hand: Hand): Hand {
  return hand.map((pt) => ({ x: 1 - pt.x, y: 1 - pt.y, z: 0 }));
}

export const OPEN = { index: true, middle: true, ring: true, pinky: true };
export const FIST = {};
export const PEACE = { index: true, middle: true };
export const ROCK = { index: true, pinky: true };
export const CALL = { pinky: true, thumb: 'side' as const };
export const THUMBS_UP = { thumb: 'up' as const };
export const POINT = { index: true };
/** A real pinch: index bent to meet the thumb, the other fingers curled. */
export const PINCH_CURLED = { index: 'bent' as const, pinch: true };
