// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gestureConfirm } from '../src';

const gesture = (name: string) =>
  window.dispatchEvent(new CustomEvent('gesture-control', { detail: { type: 'gesture', name: name, x: 0, y: 0 } }));
const card = () => document.querySelector('[data-gesture-confirm]')?.shadowRoot?.querySelector('.card') as HTMLElement | undefined;

afterEach(() => vi.useRealTimers());

describe('gestureConfirm', () => {
  it('👍 accepts, shows a green result with a 3-second countdown, then closes', async () => {
    vi.useFakeTimers();
    document.documentElement.lang = 'es';
    const p = gestureConfirm({ title: '¿Aprobar?' });
    expect(card()!.querySelector('h2')!.textContent).toBe('¿Aprobar?');
    gesture('peace'); // other gestures are ignored
    expect(card()!.classList.contains('accepted')).toBe(false);
    gesture('thumbs-up');
    expect(card()!.classList.contains('accepted')).toBe(true);
    expect(card()!.querySelector('h2')!.textContent).toBe('¡Captado! Aceptado');
    expect(card()!.querySelector('p')!.textContent).toBe('Se cierra en 3…');
    vi.advanceTimersByTime(1000);
    expect(card()!.querySelector('p')!.textContent).toBe('Se cierra en 2…');
    gesture('thumbs-down'); // too late: the answer is final
    expect(card()!.classList.contains('rejected')).toBe(false);
    vi.advanceTimersByTime(2000);
    await expect(p).resolves.toBe('accepted');
    expect(card()).toBeUndefined();
  });

  it('👎 rejects in red with custom text', async () => {
    vi.useFakeTimers();
    const p = gestureConfirm({ lang: 'en', rejectedText: 'Request rejected', resultMs: 1000 });
    gesture('thumbs-down');
    expect(card()!.classList.contains('rejected')).toBe(true);
    expect(card()!.querySelector('h2')!.textContent).toBe('Request rejected');
    vi.advanceTimersByTime(1000);
    await expect(p).resolves.toBe('rejected');
  });

  it('buttons work without gestures, Escape dismisses, and only one dialog opens at a time', async () => {
    vi.useFakeTimers();
    const p1 = gestureConfirm({ lang: 'en' });
    expect(gestureConfirm()).toBe(p1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await expect(p1).resolves.toBe('dismissed');
    const p2 = gestureConfirm({ lang: 'en', resultMs: 500 });
    (card()!.querySelector('.yes') as HTMLButtonElement).click();
    vi.advanceTimersByTime(500);
    await expect(p2).resolves.toBe('accepted');
  });
});
