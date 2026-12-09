// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { GestureControlToggle, parseHotkey } from '../src/element';

const key = (k: string, mods: Partial<KeyboardEventInit> = {}) => new KeyboardEvent('keydown', { key: k, ...mods });

describe('parseHotkey', () => {
  it('matches exact modifiers', () => {
    const m = parseHotkey('Alt+G');
    expect(m(key('g', { altKey: true }))).toBe(true);
    expect(m(key('G', { altKey: true }))).toBe(true);
    expect(m(key('g'))).toBe(false);
    expect(m(key('g', { altKey: true, ctrlKey: true }))).toBe(false);
    expect(parseHotkey('Ctrl+Shift+H')(key('h', { ctrlKey: true, shiftKey: true }))).toBe(true);
  });
});

describe('<gesture-control-toggle>', () => {
  it('renders a labelled button in the page language', () => {
    document.documentElement.lang = 'es';
    document.body.innerHTML = '<gesture-control-toggle></gesture-control-toggle>';
    const el = document.querySelector('gesture-control-toggle') as GestureControlToggle;
    expect(el).toBeInstanceOf(GestureControlToggle);
    const button = el.shadowRoot!.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Activar control por gestos');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('reports an error event when the camera is unavailable', async () => {
    document.body.innerHTML = '<gesture-control-toggle lang="en"></gesture-control-toggle>';
    const el = document.querySelector('gesture-control-toggle') as GestureControlToggle;
    const codes: string[] = [];
    el.addEventListener('gesture-control-error', (e) => codes.push((e as CustomEvent).detail.code));
    await el.toggle();
    expect(codes).toEqual(['unsupported']);
    expect(el.shadowRoot!.querySelector('.tip')!.textContent).toBe('Your browser cannot use the camera.');
  });
});

describe('<gesture-control-toggle> language', () => {
  it('re-labels itself when lang changes', () => {
    document.body.innerHTML = '<gesture-control-toggle lang="en"></gesture-control-toggle>';
    const el = document.querySelector('gesture-control-toggle') as GestureControlToggle;
    const button = el.shadowRoot!.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Turn on gesture control');
    el.setAttribute('lang', 'es');
    expect(button.getAttribute('aria-label')).toBe('Activar control por gestos');
  });
});
