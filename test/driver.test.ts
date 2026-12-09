// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { PageDriver } from '../src';

describe('PageDriver', () => {
  it('clicks and focuses the element under the cursor', () => {
    document.body.innerHTML = '<button id="b">ok</button><input id="i">';
    const b = document.getElementById('b')!;
    const i = document.getElementById('i')!;
    const onClick = vi.fn();
    b.addEventListener('click', onClick);
    document.elementsFromPoint = vi.fn().mockReturnValueOnce([b]).mockReturnValueOnce([i]);
    const d = new PageDriver();
    d.apply({ type: 'click', x: 10, y: 10 });
    expect(onClick).toHaveBeenCalledTimes(1);
    d.apply({ type: 'click', x: 10, y: 40 });
    expect(document.activeElement).toBe(i);
  });

  it('scrolls the window when nothing under the cursor scrolls', () => {
    document.body.innerHTML = '<p>text</p>';
    document.elementsFromPoint = vi.fn().mockReturnValue([document.querySelector('p')]);
    const spy = vi.fn();
    window.scrollBy = spy as never;
    const d = new PageDriver();
    d.apply({ type: 'move', x: 5, y: 5, pose: 'open' });
    d.apply({ type: 'scroll', dx: 0, dy: 40 });
    expect(spy).toHaveBeenCalledWith({ top: 40, left: 0 });
  });

  it('sends hover events when the element under the cursor changes', () => {
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    const a = document.getElementById('a')!;
    const b = document.getElementById('b')!;
    const seen: string[] = [];
    a.addEventListener('mouseover', () => seen.push('over-a'));
    a.addEventListener('mouseout', () => seen.push('out-a'));
    b.addEventListener('mouseover', () => seen.push('over-b'));
    document.elementsFromPoint = vi.fn().mockReturnValueOnce([a]).mockReturnValueOnce([b]);
    const d = new PageDriver();
    d.apply({ type: 'move', x: 1, y: 1, pose: 'open' });
    d.apply({ type: 'move', x: 1, y: 50, pose: 'open' });
    expect(seen).toEqual(['over-a', 'out-a', 'over-b']);
  });
});
