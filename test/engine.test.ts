import { describe, expect, it } from 'vitest';
import { GestureEngine, OneEuroFilter, PinchDetector, classifyPose, mapToViewport, pinchRatio } from '../src';
import { FIST, OPEN, PEACE, POINT, makeHand } from './hands';

const viewport = () => ({ width: 1000, height: 800 });
const engine = (o = {}) => new GestureEngine({ viewport, smoothing: { minCutoff: 1000, beta: 0 }, ...o });
const types = (a: Array<{ type: string }>) => a.map((x) => x.type);

describe('classifyPose', () => {
  it.each([
    [OPEN, 'open'],
    [FIST, 'fist'],
    [PEACE, 'peace'],
    [POINT, 'point'],
    [{ index: true, middle: true, ring: true }, 'other'],
  ])('%j → %s', (fingers, pose) => {
    expect(classifyPose(makeHand(fingers))).toBe(pose);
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

  it('holding peace toggles pause, and paused hands do not click', () => {
    const e = engine({ pauseHoldMs: 500 });
    e.update(makeHand(PEACE), 0);
    expect(types(e.update(makeHand(PEACE), 300))).not.toContain('pause');
    expect(types(e.update(makeHand(PEACE), 520))).toContain('pause');
    expect(types(e.update(makeHand(PEACE), 1200))).not.toContain('resume'); // fires once per hold
    expect(e.isPaused).toBe(true);
    expect(types(e.update(makeHand({ ...OPEN, pinch: true }), 1300))).toEqual(['move']);
    e.update(makeHand(OPEN), 1400);
    e.update(makeHand(PEACE), 1500);
    expect(types(e.update(makeHand(PEACE), 2100))).toContain('resume');
  });
});
