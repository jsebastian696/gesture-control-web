import type { Hand, Point } from '../src/gestures';

/**
 * Builds a synthetic right hand facing the camera (normalized coordinates).
 * Wrist at the bottom, fingers pointing up. `at` moves the whole hand.
 */
export function makeHand(opts: {
  index?: boolean;
  middle?: boolean;
  ring?: boolean;
  pinky?: boolean;
  pinch?: boolean;
  at?: { x: number; y: number };
}): Hand {
  const ox = (opts.at?.x ?? 0.5) - 0.5;
  const oy = (opts.at?.y ?? 0.5) - 0.5;
  const p = (x: number, y: number): Point => ({ x: x + ox, y: y + oy, z: 0 });
  const pts: Point[] = new Array(21);
  pts[0] = p(0.5, 0.8); // wrist

  // Fingers: x position per finger, MCP at y=0.6
  const fingers: Array<[number, boolean | undefined, number]> = [
    [0.44, opts.index, 5],
    [0.5, opts.middle, 9],
    [0.56, opts.ring, 13],
    [0.61, opts.pinky, 17],
  ];
  for (const [x, extended, base] of fingers) {
    pts[base] = p(x, 0.6); // MCP
    pts[base + 1] = p(x, 0.5); // PIP
    if (extended) {
      pts[base + 2] = p(x, 0.42);
      pts[base + 3] = p(x, 0.35); // tip far from the wrist
    } else {
      pts[base + 2] = p(x, 0.56);
      pts[base + 3] = p(x, 0.64); // tip folded back toward the palm
    }
  }

  // Thumb: by default away from the index tip; on pinch, touching it.
  const indexTip = pts[8]!;
  pts[1] = p(0.42, 0.75);
  pts[2] = p(0.37, 0.68);
  pts[3] = p(0.34, 0.6);
  pts[4] = opts.pinch ? { x: indexTip.x + 0.01, y: indexTip.y + 0.01, z: 0 } : p(0.3, 0.55);
  return pts;
}

export const OPEN = { index: true, middle: true, ring: true, pinky: true };
export const FIST = {};
export const PEACE = { index: true, middle: true };
export const POINT = { index: true };
