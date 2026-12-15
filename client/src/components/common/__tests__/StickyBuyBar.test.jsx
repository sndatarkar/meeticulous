import { render, screen, act } from '@testing-library/react';
import { vi } from 'vitest';
import { useRef } from 'react';
import StickyBuyBar, { useAnyInView } from '../StickyBuyBar';

test('renders figure, note and the page-supplied action', () => {
  render(<StickyBuyBar figure="₹1,999" note="Pay once, rewatch any time"><button type="button">Enroll now</button></StickyBuyBar>);
  const bar = screen.getByRole('region', { name: 'Price and checkout' });
  expect(bar.className).toBe('mt-buybar');
  expect(bar.textContent).toMatch(/₹1,999· Pay once, rewatch any time/);
  expect(screen.getByRole('button', { name: 'Enroll now' })).toBeTruthy();
});

test('hidden: slides away, inert and out of the accessibility tree', () => {
  const { container } = render(<StickyBuyBar figure="Free" hidden><button type="button">Get it</button></StickyBuyBar>);
  const bar = container.querySelector('.mt-buybar');
  expect(bar.className).toMatch(/is-hidden/);
  expect(bar.getAttribute('aria-hidden')).toBe('true');
  expect(bar.hasAttribute('inert')).toBe(true);
  expect(screen.queryByRole('button', { name: 'Get it' })).toBeNull();
});

function Probe() {
  const a = useRef(null);
  const b = useRef(null);
  const inView = useAnyInView(() => [a.current, b.current], []);
  return <><i ref={a} data-testid="a" /><i ref={b} data-testid="b" /><output>{String(inView)}</output></>;
}

test('useAnyInView: true while any target intersects, false once all are off screen', () => {
  const observers = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb) { this.cb = cb; this.els = []; observers.push(this); }
    observe(el) { this.els.push(el); }
    disconnect() {}
  });
  render(<Probe />);
  const out = () => screen.getByRole('status').textContent;
  expect(out()).toBe('true'); // hidden until the first observation
  const [obs] = observers;
  const [a, b] = obs.els;
  act(() => obs.cb([{ target: a, isIntersecting: false }, { target: b, isIntersecting: false }]));
  expect(out()).toBe('false');
  act(() => obs.cb([{ target: b, isIntersecting: true }]));
  expect(out()).toBe('true');
  act(() => obs.cb([{ target: b, isIntersecting: false }]));
  expect(out()).toBe('false');
  vi.unstubAllGlobals();
});
