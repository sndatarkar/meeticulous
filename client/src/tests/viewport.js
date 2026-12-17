// Test helper: a matchMedia that answers min/max-width queries for a width you can
// change, so a test can "resize the window" across a breakpoint.
import { act } from '@testing-library/react';

export function mockViewport(initial) {
  const real = window.matchMedia;
  let width = initial;
  const lists = new Set();
  window.matchMedia = (query) => {
    const max = query.match(/max-width:\s*(\d+)px/);
    const min = query.match(/min-width:\s*(\d+)px/);
    const matches = () => (max || min ? (!max || width <= +max[1]) && (!min || width >= +min[1]) : false);
    const on = new Set();
    const mql = {
      media: query,
      get matches() { return matches(); },
      addEventListener: (_, fn) => on.add(fn),
      removeEventListener: (_, fn) => on.delete(fn),
      addListener: (fn) => on.add(fn),
      removeListener: (fn) => on.delete(fn),
      fire: () => [...on].forEach((fn) => fn({ matches: matches(), media: query })),
    };
    lists.add(mql);
    return mql;
  };
  return {
    resize: (w) => act(() => { width = w; [...lists].forEach((m) => m.fire()); }),
    restore: () => { window.matchMedia = real; },
  };
}
