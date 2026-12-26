import { Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import lazyWithRetry, { preloadSavedPage, usedChunks } from '../lazyWithRetry';

const page = (text) => vi.fn(() => Promise.resolve({ default: () => <p>{text}</p> }));
const show = (Page) => render(<Suspense fallback={<p>Loading</p>}><Page /></Suspense>);
const save = (ids) => { document.head.innerHTML = `<script type="application/json" id="__bas_lazy">${JSON.stringify(ids)}</script>`; };

afterEach(() => { cleanup(); document.head.innerHTML = ''; });

describe('lazyWithRetry on a saved (prerendered) page', () => {
  it('shows the loader when nothing was loaded first', async () => {
    show(lazyWithRetry(page('Salon')));
    expect(screen.getByText('Loading')).toBeTruthy();
    expect(await screen.findByText('Salon')).toBeTruthy();
  });

  // The saved page stays on screen until React's first commit, so that commit must hold
  // the real page: a loader there collapses the page and pushes it back (CLS up to 1.3).
  it('renders the page at once, with no loader, after preloadSavedPage', async () => {
    const factory = page('Spa');
    const Page = lazyWithRetry(factory);
    const seen = render(<Suspense fallback={null}><Page /></Suspense>); // the build visits it…
    await screen.findByText('Spa');
    const id = usedChunks().at(-1); // …and saves which chunk it used
    seen.unmount();

    const Again = lazyWithRetry(factory); // a fresh visit: same code, nothing loaded yet
    save([id + 1]);
    await preloadSavedPage();
    show(Again);
    expect(screen.queryByText('Loading')).toBeNull();
    expect(screen.getByText('Spa')).toBeTruthy();
  });

  it('does not hold up a page that was not saved, or one with unknown ids', async () => {
    expect(preloadSavedPage()).toBeNull();
    save([999999]);
    await expect(preloadSavedPage()).resolves.toBeTruthy();
  });

  it('still lets the app start when a chunk cannot be loaded', async () => {
    const Broken = lazyWithRetry(() => Promise.reject(new Error('boom')));
    const Page = lazyWithRetry(page('x'));
    expect(Broken && Page).toBeTruthy();
    save(Array.from({ length: 12 }, (_, i) => i));
    await expect(preloadSavedPage()).resolves.toBeTruthy();
  });
});
