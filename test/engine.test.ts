import { describe, expect, it } from 'vitest';
import { GestureEngine, OneEuroFilter, PinchDetector, classifyPose, mapToViewport, pinchRatio } from '../src';
import { CALL, FIST, OPEN, PEACE, POINT, ROCK, THUMBS_UP, makeHand, upsideDown } from './hands';

const viewport = () => ({ width: 1000, height: 800 });
const engine = (o = {}) => new GestureEngine({ viewport, smoothing: { minCutoff: 1000, beta: 0 }, ...o });
const types = (a: Array<{ type: string }>) => a.map((x) => x.type);

describe('classifyPose', () => {
  it.each([
    [OPEN, 'open'],
    [FIST, 'fist'],
    [PEACE, 'peace'],
    [POINT, 'point'],
    [ROCK, 'rock'],
    [CALL, 'call'],
    [THUMBS_UP, 'thumbs-up'],
    [{ index: true, middle: true, ring: true }, 'other'],
  ])('%j → %s', (fingers, pose) => {
    expect(classifyPose(makeHand(fingers))).toBe(pose);
  });
  it('thumbs down is a thumbs up turned upside down', () => {
    expect(classifyPose(upsideDown(makeHand(THUMBS_UP)))).toBe('thumbs-down');
  });
  it('a folded thumb is a fist, not a thumbs up', () => {
    expect(classifyPose(makeHand({ thumb: 'folded' }))).toBe('fist');
    expect(classifyPose(makeHand({ thumb: 'side' }))).toBe('fist');
  });
  it('does not depend on where the hand is', () => {
    expect(classifyPose(makeHand({ ...OPEN, at: { x: 0.2, y: 0.3 } }))).toBe('open');
  });
});

describe('PinchDetector', () => {
  it('detects a pinch with hysteresis', () => {
    expect(pinchRatio(makeHand({ ...OPEN, pinch: true }))).toBeLessThan(0.3);
    expect(pinchRatio(makeHand(OPEN))).toBeGreaterThan(0.45);
    const d = new PinchDetector();
    expect(d.update(makeHand(OPEN))).toBeNull();
    expect(d.update(makeHand({ ...OPEN, pinch: true }))).toBe('down');
    expect(d.update(makeHand({ ...OPEN, pinch: true }))).toBeNull();
    expect(d.update(makeHand(OPEN))).toBe('up');
  });
  it('releases when the hand disappears', () => {
    const d = new PinchDetector();
    d.update(makeHand({ ...OPEN, pinch: true }));
    expect(d.update(null)).toBe('up');
  });
});

describe('mapToViewport', () => {
  it('mirrors and uses the central area', () => {
    expect(mapToViewport({ x: 0.5, y: 0.5 }, { width: 1000, height: 800 })).toEqual({ x: 500, y: 400 });
    // Hand on the camera's left (x=0.15) is the user's right → right edge after mirroring.
    expect(mapToViewport({ x: 0.15, y: 0.15 }, { width: 1000, height: 800 })).toEqual({ x: 1000, y: 0 });
    expect(mapToViewport({ x: 0.0, y: 1 }, { width: 1000, height: 800 })).toEqual({ x: 1000, y: 800 });
    expect(mapToViewport({ x: 0.15, y: 0.5 }, { width: 1000, height: 800 }, { mirror: false }).x).toBe(0);
  });
});

describe('OneEuroFilter', () => {
  it('smooths jitter when still', () => {
    const f = new OneEuroFilter(1, 0);
    let out = 0;
    for (let i = 0; i < 30; i++) out = f.filter(i % 2 ? 105 : 95, i * 16);
    expect(Math.abs(out - 100)).toBeLessThan(3);
  });
  it('first value passes through', () => {
    expect(new OneEuroFilter().filter(42, 0)).toBe(42);
  });
});

describe('GestureEngine', () => {
  it('reports hand found, moves and hand lost', () => {
    const e = engine();
    const a = e.update(makeHand(OPEN), 0);
    expect(types(a)).toEqual(['hand-found', 'move']);
    expect(e.update(null, 16)).toEqual([{ type: 'hand-lost' }]);
    expect(e.update(null, 32)).toEqual([]);
  });

  it('a quick pinch is a click at the press position', () => {
    const e = engine();
    e.update(makeHand(OPEN), 0);
    const press = e.update(makeHand({ ...OPEN, pinch: true }), 16);
    expect(types(press)).toEqual(['press']);
    expect(e.update(makeHand({ ...OPEN, pinch: true }), 100)).toEqual([]);
    const up = e.update(makeHand(OPEN), 200);
    expect(types(up)).toEqual(['click', 'move']);
    const p = press[0] as { x: number; y: number };
    expect(up[0]).toMatchObject({ x: p.x, y: p.y });
  });

  it('pinch and move is a drag', () => {
    const e = engine();
    e.update(makeHand(OPEN), 0);
    e.update(makeHand({ ...OPEN, pinch: true }), 16);
    const moved = e.update(makeHand({ ...OPEN, pinch: true, at: { x: 0.4, y: 0.5 } }), 50);
    expect(types(moved)).toEqual(['drag-start', 'drag-move']);
    const end = e.update(makeHand({ ...OPEN, at: { x: 0.4, y: 0.5 } }), 80);
    expect(types(end)).toEqual(['drag-end', 'move']);
  });

  it('a long pinch without moving becomes a drag', () => {
    const e = engine();
    e.update(makeHand(OPEN), 0);
    e.update(makeHand({ ...OPEN, pinch: true }), 16);
    expect(types(e.update(makeHand({ ...OPEN, pinch: true }), 600))).toEqual(['drag-start', 'drag-move']);
  });

  it('losing the hand while dragging ends the drag', () => {
    const e = engine();
    e.update(makeHand(OPEN), 0);
    e.update(makeHand({ ...OPEN, pinch: true }), 16);
    e.update(makeHand({ ...OPEN, pinch: true }), 600);
    expect(types(e.update(null, 620))).toEqual(['drag-end', 'hand-lost']);
  });

  it('moving a closed fist scrolls like grabbing the page', () => {
    const e = engine();
    e.update(makeHand({ ...FIST, at: { x: 0.5, y: 0.6 } }), 0);
    const up = e.update(makeHand({ ...FIST, at: { x: 0.5, y: 0.5 } }), 16);
    const scroll = up.find((a) => a.type === 'scroll') as { dy: number } | undefined;
    expect(scroll).toBeDefined();
    expect(scroll!.dy).toBeGreaterThan(0); // hand up → page scrolls down
  });

  it('a fist never counts as a pinch', () => {
    const e = engine();
    e.update(makeHand(OPEN), 0);
    const a = e.update(makeHand({ ...FIST, pinch: true }), 16);
    expect(types(a)).not.toContain('press');
  });

  it.each([
    [PEACE, 'peace'],
    [THUMBS_UP, 'thumbs-up'],
    [ROCK, 'rock'],
    [CALL, 'call'],
  ] as const)('holding %j fires "%s" once', (fingers, name) => {
    const e = engine({ gestureHoldMs: 300 });
    const gestures = (a: Array<{ type: string; name?: string }>) => a.filter((x) => x.type === 'gesture').map((x) => x.name);
    expect(gestures(e.update(makeHand(fingers), 0))).toEqual([]);
    expect(gestures(e.update(makeHand(fingers), 200))).toEqual([]);
    expect(gestures(e.update(makeHand(fingers), 320))).toEqual([name]);
    expect(gestures(e.update(makeHand(fingers), 900))).toEqual([]); // once per hold
    e.update(makeHand(OPEN), 950);
    e.update(makeHand(fingers), 1000);
    expect(gestures(e.update(makeHand(fingers), 1400))).toEqual([name]); // again after letting go
  });

  it('thumbs down fires on an upside-down thumbs up', () => {
    const e = engine({ gestureHoldMs: 100 });
    e.update(upsideDown(makeHand(THUMBS_UP)), 0);
    expect(e.update(upsideDown(makeHand(THUMBS_UP)), 150)).toContainEqual(expect.objectContaining({ type: 'gesture', name: 'thumbs-down' }));
  });

  it('a thumbs up never scrolls or clicks', () => {
    const e = engine();
    e.update(makeHand({ ...THUMBS_UP, at: { x: 0.5, y: 0.6 } }), 0);
    const a = e.update(makeHand({ ...THUMBS_UP, at: { x: 0.5, y: 0.4 } }), 16);
    expect(types(a)).not.toContain('scroll');
    expect(types(a)).not.toContain('press');
  });

  it('a fast sweep of the open hand is a swipe (mirrored like a selfie)', () => {
    const e = engine();
    const g = (a: Array<{ type: string; name?: string }>) => a.filter((x) => x.type === 'gesture').map((x) => x.name);
    e.update(makeHand({ ...OPEN, at: { x: 0.7, y: 0.5 } }), 0);
    e.update(makeHand({ ...OPEN, at: { x: 0.55, y: 0.5 } }), 100);
    // Camera x going down = the user's hand moving to their right = screen right.
    expect(g(e.update(makeHand({ ...OPEN, at: { x: 0.4, y: 0.5 } }), 200))).toEqual(['swipe-right']);
    e.update(makeHand({ ...OPEN, at: { x: 0.4, y: 0.5 } }), 1200);
    e.update(makeHand({ ...OPEN, at: { x: 0.55, y: 0.5 } }), 1300);
    expect(g(e.update(makeHand({ ...OPEN, at: { x: 0.7, y: 0.5 } }), 1400))).toEqual(['swipe-left']);
  });

  it('a slow move is not a swipe', () => {
    const e = engine();
    const all: string[] = [];
    for (let i = 0; i <= 10; i++) {
      for (const a of e.update(makeHand({ ...OPEN, at: { x: 0.7 - i * 0.03, y: 0.5 } }), i * 200)) all.push(a.type);
    }
    expect(all).not.toContain('gesture');
  });

  it('paused: gestures still fire but nothing is clicked', () => {
    const e = engine({ gestureHoldMs: 100 });
    e.setPaused(true);
    e.update(makeHand(OPEN), 0);
    expect(types(e.update(makeHand({ ...OPEN, pinch: true }), 16))).toEqual(['move']);
    e.update(makeHand(THUMBS_UP), 50);
    expect(types(e.update(makeHand(THUMBS_UP), 200))).toContain('gesture');
  });
});

describe('two-hand zoom', () => {
  const g = (a: Array<{ type: string }>) => a.map((x) => x.type);
  const left = (x: number, pinch = true) => makeHand({ ...OPEN, pinch: pinch, at: { x: x, y: 0.5 } });

  it('pinching with both hands and spreading them zooms in', () => {
    const e = engine();
    expect(g(e.update([left(0.55), left(0.45)], 0))).toEqual(['hand-found', 'zoom-start']);
    const spread = e.update([left(0.65), left(0.35)], 50);
    const z = spread.find((a) => a.type === 'zoom') as { scale: number };
    expect(z.scale).toBeGreaterThan(1.5);
    const closer = e.update([left(0.57), left(0.43)], 100).find((a) => a.type === 'zoom') as { scale: number };
    expect(closer.scale).toBeLessThan(z.scale);
    expect(g(e.update([left(0.57, false), left(0.43, false)], 150))).toContain('zoom-end');
  });

  it('a zoom never ends in a click, even if one hand keeps pinching', () => {
    const e = engine();
    e.update(left(0.5, false), 0);
    e.update(left(0.5), 16); // one-hand pinch starts…
    e.update([left(0.55), left(0.45)], 32); // …then the second hand joins: zoom
    e.update([left(0.6), left(0.4)], 64);
    // The hand that kept pinching opens: that must not click.
    const after = [...e.update(left(0.6), 96), ...e.update(left(0.6), 112), ...e.update(left(0.6, false), 128)];
    expect(g(after)).not.toContain('click');
    expect(g(after)).not.toContain('press');
    // A new pinch afterwards is a normal click again.
    e.update(left(0.6), 160);
    expect(g(e.update(left(0.6, false), 200))).toContain('click');
  });

  it('two hands that are not both pinching drive the cursor normally', () => {
    const e = engine();
    const a = e.update([left(0.55, false), left(0.45)], 0);
    expect(g(a)).not.toContain('zoom-start');
    expect(g(a)).toContain('hand-found');
  });
});
