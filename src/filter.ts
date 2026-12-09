/**
 * One Euro filter (Casiez et al., CHI 2012): smooths jitter when the hand is
 * still, stays responsive when it moves fast.
 */
class LowPass {
  private y: number | null = null;
  filter(x: number, alpha: number): number {
    this.y = this.y === null ? x : alpha * x + (1 - alpha) * this.y;
    return this.y;
  }
  get last(): number | null {
    return this.y;
  }
  reset(): void {
    this.y = null;
  }
}

const alpha = (cutoff: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuroFilter {
  private x = new LowPass();
  private dx = new LowPass();
  private lastT: number | null = null;

  /**
   * @param minCutoff Hz — lower = smoother when still.
   * @param beta      speed coefficient — higher = less lag when moving fast.
   * @param dCutoff   Hz for the derivative.
   */
  constructor(
    private readonly minCutoff = 1.2,
    private readonly beta = 0.02,
    private readonly dCutoff = 1,
  ) {}

  /** @param t timestamp in milliseconds */
  filter(value: number, t: number): number {
    if (this.lastT === null || this.x.last === null) {
      this.lastT = t;
      this.dx.filter(0, 1);
      return this.x.filter(value, 1);
    }
    const dt = Math.max((t - this.lastT) / 1000, 1e-3);
    this.lastT = t;
    const derivative = (value - this.x.last) / dt;
    const edx = this.dx.filter(derivative, alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    return this.x.filter(value, alpha(cutoff, dt));
  }

  reset(): void {
    this.x.reset();
    this.dx.reset();
    this.lastT = null;
  }
}

/** Maps a camera point (0..1) to the viewport, mirrored like a selfie, using only the central area of the frame. */
export function mapToViewport(
  p: { x: number; y: number },
  viewport: { width: number; height: number },
  options: { mirror?: boolean; margin?: number } = {},
): { x: number; y: number } {
  const m = options.margin ?? 0.15;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const nx = options.mirror === false ? p.x : 1 - p.x;
  const x = clamp((nx - m) / (1 - 2 * m));
  const y = clamp((p.y - m) / (1 - 2 * m));
  return { x: x * viewport.width, y: y * viewport.height };
}
