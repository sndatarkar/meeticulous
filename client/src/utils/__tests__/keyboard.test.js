import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import watchKeyboard from '../keyboard';

// A phone: 360x800 screen, 680px of page with the keyboard closed.
const root = document.documentElement;
let vv; let stop; let real;
const set = (obj, props) => Object.entries(props).forEach(([k, value]) => Object.defineProperty(obj, k, { value, configurable: true, writable: true }));
const viewport = ({ inner, visual = inner, width = 360, offsetTop = 0, scale = 1 }) => {
  set(window, { innerHeight: inner, innerWidth: width });
  Object.assign(vv, { height: visual, offsetTop, scale });
  vv.dispatchEvent(new Event('resize'));
  vi.runAllTimers();
};
const focus = (el) => { el.focus(); vi.runAllTimers(); };
const isOpen = () => root.classList.contains('kb-open');

beforeEach(() => {
  vi.useFakeTimers();
  real = { mm: window.matchMedia, h: window.innerHeight, w: window.innerWidth };
  vv = Object.assign(new EventTarget(), { height: 680, offsetTop: 0, scale: 1 });
  set(window, { visualViewport: vv, innerHeight: 680, innerWidth: 360 });
  set(window.screen, { width: 360, height: 800 });
  window.matchMedia = (q) => ({ matches: q.includes('coarse') });
  document.body.innerHTML = '<input id="a"><textarea id="b"></textarea><input id="c" type="checkbox"><div class="mt-hide-while-typing"><input id="d"></div>';
  stop = watchKeyboard();
});
afterEach(() => {
  stop();
  window.matchMedia = real.mm;
  set(window, { innerHeight: real.h, innerWidth: real.w, visualViewport: undefined });
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('watchKeyboard', () => {
  it('Android: open when the page shrinks around a focused field', () => {
    focus(document.getElementById('a'));
    expect(isOpen()).toBe(false); // focused, but no keyboard yet
    viewport({ inner: 380 });
    expect(isOpen()).toBe(true);
    expect(root.style.getPropertyValue('--kb-inset')).toBe('0px'); // the page already shrank
  });

  it('closes when the keyboard is dismissed with Back, though the field keeps focus', () => {
    focus(document.getElementById('a'));
    for (let i = 0; i < 5; i += 1) {
      viewport({ inner: 380 });
      expect(isOpen()).toBe(true);
      viewport({ inner: 680 });
      expect(document.activeElement.id).toBe('a');
      expect(isOpen()).toBe(false);
    }
  });

  it('iPhone: the keyboard overlays the page, so its height is reported', () => {
    focus(document.getElementById('b'));
    viewport({ inner: 680, visual: 380 });
    expect(isOpen()).toBe(true);
    expect(root.style.getPropertyValue('--kb-inset')).toBe('300px');
    viewport({ inner: 680, visual: 680 });
    expect(isOpen()).toBe(false);
    expect(root.style.getPropertyValue('--kb-inset')).toBe('0px');
  });

  it('survives rotation with the keyboard open and closed', () => {
    focus(document.getElementById('a'));
    viewport({ inner: 380 });
    viewport({ inner: 110, width: 800 });
    expect(isOpen()).toBe(true);
    viewport({ inner: 280, width: 800 });
    expect(isOpen()).toBe(false);
    viewport({ inner: 680, width: 360 });
    expect(isOpen()).toBe(false);
  });

  it('is not fooled by a checkbox, pinch zoom, a blurred field or a field inside the hidden chrome', () => {
    focus(document.getElementById('c'));
    viewport({ inner: 380 });
    expect(isOpen()).toBe(false);
    focus(document.getElementById('d'));
    expect(isOpen()).toBe(false);
    viewport({ inner: 680 });
    focus(document.getElementById('a'));
    viewport({ inner: 680, visual: 340, scale: 2 });
    expect(isOpen()).toBe(false);
    viewport({ inner: 380 });
    expect(isOpen()).toBe(true);
    document.activeElement.blur();
    vi.runAllTimers();
    expect(isOpen()).toBe(false);
  });

  it('keeps the field being typed in on screen when the keyboard opens', () => {
    const a = document.getElementById('a');
    a.scrollIntoView = vi.fn();
    focus(a);
    viewport({ inner: 380 });
    expect(a.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('does nothing on a mouse device', () => {
    stop();
    window.matchMedia = () => ({ matches: false });
    stop = watchKeyboard();
    focus(document.getElementById('a'));
    viewport({ inner: 380 });
    expect(isOpen()).toBe(false);
  });
});
