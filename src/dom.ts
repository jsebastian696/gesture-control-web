/**
 * Turns engine actions into real page interactions: synthetic pointer/mouse
 * events, focus, clicks and scrolling, plus the on-screen cursor.
 */
import type { GestureAction } from './engine';
import type { Hand } from './gestures';

const OVERLAY_ATTR = 'data-gesture-control';

function eventInit(x: number, y: number, buttons: number): MouseEventInit & PointerEventInit {
  return {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: x,
    clientY: y,
    screenX: x,
    screenY: y,
    button: 0,
    buttons: buttons,
    pointerId: 777,
    pointerType: 'mouse',
    isPrimary: true,
  };
}

function fire(el: Element, type: string, x: number, y: number, buttons = 0): void {
  const init = eventInit(x, y, buttons);
  const Ctor = type.startsWith('pointer') && typeof PointerEvent !== 'undefined' ? PointerEvent : MouseEvent;
  el.dispatchEvent(new Ctor(type, init));
}

/** Topmost page element at a point, ignoring the cursor overlay. */
export function elementAt(x: number, y: number): Element | null {
  const list = document.elementsFromPoint?.(x, y) ?? [document.elementFromPoint(x, y)];
  for (const el of list) {
    if (el && !el.closest(`[${OVERLAY_ATTR}]`)) return el;
  }
  return null;
}

const FOCUSABLE = 'input, textarea, select, button, a[href], [tabindex], [contenteditable=""], [contenteditable="true"]';

function scrollableParent(el: Element | null, dy: number, dx: number): Element | null {
  let node: Element | null = el;
  while (node && node !== document.body && node !== document.documentElement) {
    const s = getComputedStyle(node);
    const canY = /(auto|scroll)/.test(s.overflowY) && node.scrollHeight > node.clientHeight;
    const canX = /(auto|scroll)/.test(s.overflowX) && node.scrollWidth > node.clientWidth;
    if ((dy && canY) || (dx && canX)) return node;
    node = node.parentElement;
  }
  return null;
}

/** Applies engine actions to the page. Keeps hover and drag state between frames. */
export class PageDriver {
  private hovered: Element | null = null;
  private dragTarget: Element | null = null;

  apply(action: GestureAction): void {
    switch (action.type) {
      case 'move':
        this.hover(action.x, action.y);
        break;
      case 'click': {
        const el = elementAt(action.x, action.y);
        if (!el) return;
        fire(el, 'pointerdown', action.x, action.y, 1);
        fire(el, 'mousedown', action.x, action.y, 1);
        const focusable = el.closest(FOCUSABLE) as HTMLElement | null;
        focusable?.focus({ preventScroll: true });
        fire(el, 'pointerup', action.x, action.y);
        fire(el, 'mouseup', action.x, action.y);
        if (el instanceof HTMLElement) el.click();
        else fire(el, 'click', action.x, action.y);
        break;
      }
      case 'drag-start': {
        const el = elementAt(action.x, action.y);
        this.dragTarget = el;
        if (!el) return;
        fire(el, 'pointerdown', action.x, action.y, 1);
        fire(el, 'mousedown', action.x, action.y, 1);
        break;
      }
      case 'drag-move': {
        const el = elementAt(action.x, action.y) ?? this.dragTarget;
        if (!el) return;
        fire(el, 'pointermove', action.x, action.y, 1);
        fire(el, 'mousemove', action.x, action.y, 1);
        break;
      }
      case 'drag-end': {
        const el = elementAt(action.x, action.y) ?? this.dragTarget;
        this.dragTarget = null;
        if (!el) return;
        fire(el, 'pointerup', action.x, action.y);
        fire(el, 'mouseup', action.x, action.y);
        break;
      }
      case 'scroll': {
        const p = this.lastPoint;
        const target = scrollableParent(p ? elementAt(p.x, p.y) : null, action.dy, action.dx);
        if (target) target.scrollBy({ top: action.dy, left: action.dx });
        else window.scrollBy({ top: action.dy, left: action.dx });
        break;
      }
      case 'hand-lost':
        this.leave();
        break;
      default:
        break;
    }
  }

  private lastPoint: { x: number; y: number } | null = null;

  private hover(x: number, y: number): void {
    this.lastPoint = { x: x, y: y };
    const el = elementAt(x, y);
    if (el !== this.hovered) {
      if (this.hovered) {
        fire(this.hovered, 'pointerout', x, y);
        fire(this.hovered, 'mouseout', x, y);
      }
      if (el) {
        fire(el, 'pointerover', x, y);
        fire(el, 'mouseover', x, y);
      }
      this.hovered = el;
    }
    if (el) {
      fire(el, 'pointermove', x, y);
      fire(el, 'mousemove', x, y);
    }
  }

  leave(): void {
    if (this.hovered && this.lastPoint) {
      fire(this.hovered, 'pointerout', this.lastPoint.x, this.lastPoint.y);
      fire(this.hovered, 'mouseout', this.lastPoint.x, this.lastPoint.y);
    }
    this.hovered = null;
  }
}

const OVERLAY_CSS = (accent: string, z: number) => `
:host{all:initial}
.cursor{position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;
  border:3px solid ${accent};background:color-mix(in srgb,${accent} 18%,transparent);box-shadow:0 0 0 2px rgba(255,255,255,.85),0 2px 10px rgba(0,0,0,.35);
  pointer-events:none;z-index:${z};transition:transform .08s,opacity .2s,background .1s;will-change:transform;opacity:0}
.cursor.visible{opacity:1}
.cursor.pressed{background:${accent};transform-origin:center}
.cursor.paused{border-color:#9aa3ae;background:rgba(154,163,174,.25)}
.cursor.scrolling{border-style:dashed}
.ripple{position:fixed;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:3px solid ${accent};
  pointer-events:none;z-index:${z};animation:rip .45s ease-out forwards}
@keyframes rip{from{transform:scale(.4);opacity:1}to{transform:scale(1.6);opacity:0}}
.preview{position:fixed;right:12px;bottom:12px;width:var(--gesture-preview-width,176px);aspect-ratio:4/3;border-radius:12px;overflow:hidden;
  z-index:${z};pointer-events:none;box-shadow:0 6px 24px rgba(0,0,0,.3);background:#000;opacity:.92}
.preview video,.preview canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
.badge{position:absolute;left:8px;top:8px;font:600 11px/1 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);padding:4px 7px;border-radius:999px}
@media (prefers-reduced-motion:reduce){.ripple{animation-duration:.01s}}
`;

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
] as const;

/** The on-screen cursor and the optional camera preview, in their own shadow root. */
export class Overlay {
  readonly host: HTMLElement;
  private readonly cursor: HTMLElement;
  private readonly preview: HTMLElement | null;
  private readonly canvas: HTMLCanvasElement | null;
  private readonly badge: HTMLElement | null;

  constructor(opts: { accent: string; zIndex: number; preview: boolean; video: HTMLVideoElement }) {
    this.host = document.createElement('div');
    this.host.setAttribute(OVERLAY_ATTR, '');
    const shadow = this.host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = OVERLAY_CSS(opts.accent, opts.zIndex);
    this.cursor = document.createElement('div');
    this.cursor.className = 'cursor';
    this.cursor.setAttribute('aria-hidden', 'true');
    shadow.append(style, this.cursor);

    if (opts.preview) {
      this.preview = document.createElement('div');
      this.preview.className = 'preview';
      this.preview.setAttribute('aria-hidden', 'true');
      this.canvas = document.createElement('canvas');
      this.canvas.width = 320;
      this.canvas.height = 240;
      this.badge = document.createElement('span');
      this.badge.className = 'badge';
      this.preview.append(opts.video, this.canvas, this.badge);
      shadow.append(this.preview);
    } else {
      this.preview = null;
      this.canvas = null;
      this.badge = null;
      opts.video.style.display = 'none';
      shadow.append(opts.video);
    }
    document.body.append(this.host);
  }

  setBadge(text: string): void {
    if (this.badge) this.badge.textContent = text;
  }

  render(action: GestureAction, paused: boolean): void {
    const c = this.cursor;
    switch (action.type) {
      case 'move':
      case 'drag-move':
        c.style.left = `${action.x}px`;
        c.style.top = `${action.y}px`;
        c.classList.add('visible');
        c.classList.toggle('scrolling', false);
        break;
      case 'press':
      case 'drag-start':
        c.classList.add('pressed');
        break;
      case 'click':
        c.classList.remove('pressed');
        this.ripple(action.x, action.y);
        break;
      case 'drag-end':
        c.classList.remove('pressed');
        break;
      case 'scroll':
        c.classList.add('scrolling');
        break;
      case 'hand-lost':
        c.classList.remove('visible', 'pressed', 'scrolling');
        break;
      default:
        break;
    }
    c.classList.toggle('paused', paused);
  }

  drawHand(hand: Hand | null): void {
    const cv = this.canvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!hand) return;
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of BONES) {
      ctx.moveTo(hand[a]!.x * cv.width, hand[a]!.y * cv.height);
      ctx.lineTo(hand[b]!.x * cv.width, hand[b]!.y * cv.height);
    }
    ctx.stroke();
    ctx.fillStyle = '#2dc8ff';
    for (const p of hand) {
      ctx.beginPath();
      ctx.arc(p.x * cv.width, p.y * cv.height, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private ripple(x: number, y: number): void {
    const r = document.createElement('div');
    r.className = 'ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    this.cursor.parentNode!.append(r);
    setTimeout(() => r.remove(), 500);
  }

  destroy(): void {
    this.host.remove();
  }
}
