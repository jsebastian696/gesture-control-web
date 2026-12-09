import { GestureControlError, startGestureControl, type GestureControl } from './cursor';
import type { PreviewSize } from './dom';
import { messagesFor } from './messages';

const Base = (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) as typeof HTMLElement;

const HAND =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>';

/** Parses `Alt+G`, `Ctrl+Shift+H`… into a matcher. */
export function parseHotkey(spec: string): (e: KeyboardEvent) => boolean {
  const parts = spec.toLowerCase().split('+').map((s) => s.trim());
  const key = parts.pop() ?? '';
  const mods = new Set(parts);
  return (e) =>
    e.key.toLowerCase() === key &&
    e.altKey === mods.has('alt') &&
    e.ctrlKey === mods.has('ctrl') &&
    e.shiftKey === mods.has('shift') &&
    e.metaKey === (mods.has('meta') || mods.has('cmd'));
}

/**
 * `<gesture-control-toggle>` — a button (and hotkey) that turns the gesture cursor on and off.
 *
 * Attributes: `lang`, `hotkey` (default `Alt+G`, `none` to disable), `preview` (`small` | `large` | `none`),
 * `preview-target` (CSS selector of an element to put the camera in), `accent`.
 * Events: `gesture-control-start`, `gesture-control-stop`, `gesture-control-error` (detail `{ code, message }`).
 */
export class GestureControlToggle extends Base {
  static readonly tag = 'gesture-control-toggle';
  static get observedAttributes() {
    return ['lang', 'preview'];
  }
  private cursor: GestureControl | null = null;
  private busy = false;
  private button!: HTMLButtonElement;
  private tip!: HTMLElement;
  private onKey = (e: KeyboardEvent) => {
    const spec = this.getAttribute('hotkey') ?? 'Alt+G';
    if (spec !== 'none' && parseHotkey(spec)(e)) {
      e.preventDefault();
      void this.toggle();
    }
  };
  private onStop = () => {
    this.cursor = null;
    this.render();
  };

  connectedCallback(): void {
    if (!this.shadowRoot) {
      const shadow = this.attachShadow({ mode: 'open' });
      shadow.innerHTML = `<style>
        :host{display:inline-block;position:relative}
        button{font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:.5em;padding:var(--gesture-button-padding,.6em 1.1em);
          border-radius:var(--gesture-button-radius,999px);border:0;background:var(--gesture-button-bg,#111);color:var(--gesture-button-color,#fff)}
        button[aria-pressed="true"]{background:var(--gesture-button-active,#2dc8ff);color:#05222d}
        button:disabled{opacity:.6;cursor:progress}
        svg{width:1.2em;height:1.2em}
        .tip{position:absolute;top:calc(100% + 8px);left:0;width:max-content;max-width:min(360px,90vw);font:13px/1.4 system-ui,sans-serif;
          background:#111;color:#fff;padding:8px 10px;border-radius:8px;z-index:10}
        .tip.error{background:#b42318}
        [hidden]{display:none!important}
      </style><button type="button" part="button" aria-pressed="false">${HAND}<slot></slot></button><div class="tip" part="tip" role="status" hidden></div>`;
      this.button = shadow.querySelector('button')!;
      this.tip = shadow.querySelector('.tip') as HTMLElement;
      this.button.addEventListener('click', () => void this.toggle());
    }
    document.addEventListener('keydown', this.onKey);
    window.addEventListener('gesture-control-stop', this.onStop);
    this.render();
  }

  attributeChangedCallback(name: string): void {
    if (name === 'preview' && this.cursor?.running) this.cursor.setPreview(this.previewSize());
    if (this.button) this.render();
  }

  private previewSize(): PreviewSize {
    const p = this.getAttribute('preview');
    if (p === 'large' || p === 'none' || p === 'small') return p;
    return this.hasAttribute('no-preview') ? 'none' : 'small';
  }

  /** The running controller, if any (to pause it, change the preview…). */
  get controller(): GestureControl | null {
    return this.cursor?.running ? this.cursor : null;
  }

  disconnectedCallback(): void {
    document.removeEventListener('keydown', this.onKey);
    window.removeEventListener('gesture-control-stop', this.onStop);
    this.cursor?.stop();
  }

  private get t() {
    return messagesFor(this.getAttribute('lang') ?? document.documentElement.lang ?? navigator.language);
  }

  private render(): void {
    const on = Boolean(this.cursor?.running);
    this.button.setAttribute('aria-pressed', String(on));
    this.button.disabled = this.busy;
    const label = this.busy ? this.t.loading : on ? this.t.stop : this.t.start;
    this.button.setAttribute('aria-label', label);
    this.button.title = label;
    if (!this.textContent?.trim()) this.button.querySelector('slot')!.textContent = label;
  }

  private showTip(text: string, error = false, ms = 0): void {
    this.tip.textContent = text;
    this.tip.classList.toggle('error', error);
    this.tip.hidden = !text;
    if (ms) setTimeout(() => (this.tip.hidden = true), ms);
  }

  private watchPermission(): void {
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((status) => {
        status.onchange = () => {
          if (status.state === 'granted') {
            status.onchange = null;
            this.showTip('');
          }
        };
      })
      .catch(() => undefined);
  }

  async toggle(): Promise<void> {
    if (this.busy) return;
    if (this.cursor?.running) {
      this.cursor.stop();
      this.cursor = null;
      this.render();
      this.dispatchEvent(new CustomEvent('gesture-control-stop', { bubbles: true, composed: true }));
      return;
    }
    this.busy = true;
    this.showTip('');
    this.render();
    try {
      this.cursor = await startGestureControl({
        preview: this.previewSize(),
        previewTarget: this.getAttribute('preview-target'),
        lang: this.getAttribute('lang') ?? undefined,
        accentColor: this.getAttribute('accent') ?? undefined,
      });
      this.showTip(this.t.help, false, 6000);
      this.dispatchEvent(new CustomEvent('gesture-control-start', { bubbles: true, composed: true }));
    } catch (e) {
      const code = e instanceof GestureControlError ? e.code : 'unknown';
      const message = this.t.errors[code];
      // Instructions stay visible until the next attempt…
      this.showTip(message, true);
      // …or until the user grants the camera in the browser's site settings.
      if (code === 'blocked' || code === 'not-allowed') this.watchPermission();
      this.dispatchEvent(new CustomEvent('gesture-control-error', { bubbles: true, composed: true, detail: { code: code, message: message } }));
    } finally {
      this.busy = false;
      this.render();
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get(GestureControlToggle.tag)) {
  customElements.define(GestureControlToggle.tag, GestureControlToggle);
}

declare global {
  interface HTMLElementTagNameMap {
    'gesture-control-toggle': GestureControlToggle;
  }
}
