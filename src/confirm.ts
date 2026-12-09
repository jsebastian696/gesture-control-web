import type { GestureAction } from './engine';
import { messagesFor } from './messages';

export interface GestureConfirmOptions {
  /** Big question at the top. Default: "Do you confirm?" in the chosen language. */
  title?: string;
  /** Text under the title. Default: "Show 👍 to accept or 👎 to reject". */
  message?: string;
  /** Text of the green result. */
  acceptedText?: string;
  /** Text of the red result. */
  rejectedText?: string;
  /** How long the result stays, with a countdown (ms). Default 3000. */
  resultMs?: number;
  /** `es`, `en`, `pt`. Default: the page language. */
  lang?: string;
  /** z-index. Default 2147483100 (above the gesture cursor preview). */
  zIndex?: number;
}

export type ConfirmResult = 'accepted' | 'rejected' | 'dismissed';

const CSS = (z: number) => `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.backdrop{position:fixed;inset:0;z-index:${z};display:flex;align-items:center;justify-content:center;padding:20px;
  background:rgba(8,10,14,.55);backdrop-filter:blur(3px);animation:fade .18s ease-out}
.card{width:min(520px,100%);background:#fff;color:#111;border-radius:22px;padding:28px 26px 24px;text-align:center;
  box-shadow:0 24px 70px rgba(0,0,0,.35);animation:pop .22s cubic-bezier(.2,.9,.3,1.3)}
.icon{font-size:64px;line-height:1;margin-bottom:10px}
h2{margin:0 0 8px;font-size:26px;line-height:1.2}
p{margin:0;font-size:17px;color:#555}
.row{display:flex;gap:12px;justify-content:center;margin-top:22px;flex-wrap:wrap}
button{font:700 18px system-ui;padding:16px 22px;min-width:170px;border:0;border-radius:16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:10px}
button span{font-size:28px;line-height:1}
.yes{background:#16a34a;color:#fff}
.no{background:#dc2626;color:#fff}
button:focus-visible{outline:3px solid #111;outline-offset:3px}
.card.accepted{background:#16a34a;color:#fff}
.card.rejected{background:#dc2626;color:#fff}
.card.accepted p,.card.rejected p{color:rgba(255,255,255,.9)}
.bar{height:6px;border-radius:3px;background:rgba(255,255,255,.35);margin-top:18px;overflow:hidden}
.bar i{display:block;height:100%;width:100%;background:#fff;transform-origin:left;animation:shrink var(--ms) linear forwards}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{transform:scale(.9);opacity:0}}
@keyframes shrink{to{transform:scaleX(0)}}
@media (prefers-reduced-motion:reduce){.backdrop,.card{animation:none}}
`;

let open: Promise<ConfirmResult> | null = null;

/**
 * Opens a confirmation dialog answered with 👍 (accept) or 👎 (reject) in front
 * of the camera — or with its buttons, Enter / Escape. Shows the result in
 * green or red with a short countdown, then closes and resolves.
 *
 * Needs a running gesture control for the hand answers (`startGestureControl()`
 * or `<gesture-control-toggle>`); the buttons always work.
 *
 * ```ts
 * const answer = await gestureConfirm({ title: 'Approve the request?' });
 * if (answer === 'accepted') approve();
 * ```
 */
export function gestureConfirm(options: GestureConfirmOptions = {}): Promise<ConfirmResult> {
  if (open) return open;
  const t = messagesFor(options.lang ?? document.documentElement.lang ?? navigator.language).confirm;
  const resultMs = options.resultMs ?? 3000;

  const host = document.createElement('div');
  host.setAttribute('data-gesture-confirm', '');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${CSS(options.zIndex ?? 2147483100)}</style>
    <div class="backdrop">
      <div class="card" role="alertdialog" aria-modal="true" aria-labelledby="t" aria-describedby="m">
        <div class="icon" aria-hidden="true">✌️</div>
        <h2 id="t"></h2>
        <p id="m"></p>
        <div class="row">
          <button type="button" class="yes"><span aria-hidden="true">👍</span><b></b></button>
          <button type="button" class="no"><span aria-hidden="true">👎</span><b></b></button>
        </div>
      </div>
    </div>`;
  const card = shadow.querySelector('.card') as HTMLElement;
  const icon = shadow.querySelector('.icon') as HTMLElement;
  const title = shadow.querySelector('h2') as HTMLElement;
  const message = shadow.querySelector('p') as HTMLElement;
  const row = shadow.querySelector('.row') as HTMLElement;
  const yes = shadow.querySelector('.yes') as HTMLButtonElement;
  const no = shadow.querySelector('.no') as HTMLButtonElement;
  title.textContent = options.title ?? t.title;
  message.textContent = options.message ?? t.hint;
  yes.querySelector('b')!.textContent = t.accept;
  no.querySelector('b')!.textContent = t.reject;
  document.body.append(host);
  yes.focus({ preventScroll: true });

  open = new Promise<ConfirmResult>((resolve) => {
    let decided = false;

    const cleanup = () => {
      window.removeEventListener('gesture-control', onGesture);
      document.removeEventListener('keydown', onKey, true);
    };
    const close = (result: ConfirmResult) => {
      cleanup();
      host.remove();
      open = null;
      resolve(result);
    };
    const decide = (result: 'accepted' | 'rejected') => {
      if (decided) return;
      decided = true;
      cleanup();
      const ok = result === 'accepted';
      card.classList.add(result);
      card.setAttribute('role', 'alert');
      icon.textContent = ok ? '✅' : '⛔';
      title.textContent = ok ? (options.acceptedText ?? t.accepted) : (options.rejectedText ?? t.rejected);
      row.remove();
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.innerHTML = '<i></i>';
      bar.style.setProperty('--ms', `${resultMs}ms`);
      card.append(bar);
      let left = Math.ceil(resultMs / 1000);
      message.textContent = t.closing.replace('{n}', String(left));
      const tick = setInterval(() => {
        left -= 1;
        if (left > 0) message.textContent = t.closing.replace('{n}', String(left));
      }, 1000);
      setTimeout(() => {
        clearInterval(tick);
        close(result);
      }, resultMs);
    };

    const onGesture = (e: Event) => {
      const a = (e as CustomEvent<GestureAction>).detail;
      if (a?.type !== 'gesture') return;
      if (a.name === 'thumbs-up') decide('accepted');
      else if (a.name === 'thumbs-down') decide('rejected');
    };
    const onKey = (e: KeyboardEvent) => {
      if (decided) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close('dismissed');
      }
    };
    window.addEventListener('gesture-control', onGesture);
    document.addEventListener('keydown', onKey, true);
    yes.addEventListener('click', () => decide('accepted'));
    no.addEventListener('click', () => decide('rejected'));
  });
  return open;
}
