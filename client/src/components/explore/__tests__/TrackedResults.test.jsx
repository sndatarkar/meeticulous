import { render, screen, fireEvent, act } from '@testing-library/react';
import { vi } from 'vitest';

import TrackedResults from '../TrackedResults';

let observers;
class FakeObserver {
  constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
  observe(el) { this.targets.add(el); }
  unobserve(el) { this.targets.delete(el); }
  disconnect() { this.targets.clear(); }
}
const look = (text, ratio) => act(() => {
  const el = screen.getByText(text).parentElement;
  observers.at(-1).callback([{ target: el, intersectionRatio: ratio }]);
});
const ITEMS = [{ id: 'a', hostUsername: 'asha' }, { id: 'b', hostUsername: 'ravi' }];
const ANSWER = { meta: { match: 'exact', total: 2 } };
const VIEW = { type: 'services', query: 'yoga', filters: {}, page: 1 };
const ui = (props = {}) => {
  const items = props.items || ITEMS;
  return (
    <TrackedResults answer={ANSWER} items={items} view={VIEW} {...props}>
      <div>{items.map((i) => <div key={i.id}><a href="#x" onClick={(e) => e.preventDefault()}>{i.id}</a></div>)}</div>
    </TrackedResults>
  );
};
// jsdom's Blob cannot be read synchronously, so keep what it was made from.
const bodies = [];
class FakeBlob { constructor([text]) { this.body = JSON.parse(text); } }
const sent = () => bodies;

beforeEach(() => {
  vi.useFakeTimers(); observers = []; bodies.length = 0; localStorage.clear();
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('Blob', FakeBlob);
  navigator.sendBeacon = (url, blob) => { expect(url).toMatch(/\/explore\/view$/); bodies.push(blob.body); return true; };
  Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); delete navigator.sendBeacon; });

test('a card counts as seen after a second on screen, not when scrolled past', () => {
  const { unmount } = render(ui({ rankOffset: 12 }));
  look('a', 0.6); act(() => vi.advanceTimersByTime(1000));
  look('b', 0.6); act(() => vi.advanceTimersByTime(400)); look('b', 0); act(() => vi.advanceTimersByTime(2000));
  unmount();
  expect(sent()).toHaveLength(1);
  expect(sent()[0]).toMatchObject({ type: 'services', query: 'yoga', match: 'exact', total: 2, seen: [{ id: 'a', rank: 13 }], clicked: [] });
});

test('opening a card links the click to the same view, once', () => {
  const { unmount } = render(ui());
  fireEvent.click(screen.getByText('b'));
  fireEvent(screen.getByText('b'), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
  fireEvent(screen.getByText('a'), new MouseEvent('auxclick', { bubbles: true, button: 2 })); // right click opens nothing
  unmount();
  expect(sent()).toHaveLength(1);
  expect(sent()[0]).toMatchObject({ seen: [{ id: 'b', rank: 2 }], clicked: [{ id: 'b', rank: 2 }] });
});

test('a search with no results is reported at once', () => {
  render(ui({ items: [], answer: { meta: { match: 'none', total: 0 } } }));
  expect(sent()).toEqual([expect.objectContaining({ match: 'none', total: 0, seen: [], clicked: [] })]);
});

test('a new answer is a new view with a new ID; a redraw is not', () => {
  const { rerender, unmount } = render(ui());
  fireEvent.click(screen.getByText('a'));
  rerender(ui());
  rerender(ui({ answer: { meta: { match: 'exact', total: 2 } } }));
  fireEvent.click(screen.getByText('a'));
  unmount();
  expect(sent()).toHaveLength(2);
  expect(sent()[0].id).not.toBe(sent()[1].id);
});

test('hiding the tab reports what is new, and only that', () => {
  render(ui());
  fireEvent.click(screen.getByText('a'));
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  fireEvent(document, new Event('visibilitychange'));
  fireEvent(document, new Event('visibilitychange'));
  expect(sent()).toHaveLength(1);
  delete document.visibilityState;
});

test("a host's own listings, admins and automated browsers are never counted", () => {
  const own = render(ui({ own: 'asha' }));
  fireEvent.click(screen.getByText('a'));
  own.unmount();
  localStorage.setItem('bas_admin', '{}');
  const admin = render(ui());
  fireEvent.click(screen.getByText('a'));
  admin.unmount();
  localStorage.clear();
  Object.defineProperty(navigator, 'webdriver', { value: true, configurable: true });
  const bot = render(ui({ items: [], answer: { meta: {} } }));
  bot.unmount();
  expect(sent()).toEqual([]);
});
