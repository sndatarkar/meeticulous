import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

let flags = {};
let ready = true;
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags, on: () => true, ready }) }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ startVendorGoogleAuth: vi.fn(), user: null }),
}));
vi.mock('../components/ContinueWithLinkedIn', () => ({
  default: () => <button>LinkedIn signup</button>,
  useLinkedinEnabled: () => true,
}));
vi.mock('../components/common/Seo', () => ({ default: () => null }));

import BecomeAHost from '../pages/BecomeAHost';
import GoogleStart from '../pages/onboarding/GoogleStart';

const pages = [['BecomeAHost', BecomeAHost], ['GoogleStart', GoogleStart]];

describe.each(pages)('%s entry CTA', (_n, Page) => {
  const view = () => render(<MemoryRouter><Page /></MemoryRouter>);
  beforeEach(() => { flags = {}; ready = true; });

  it('flag off: Google signup button, no /start link', () => {
    view();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeTruthy();
    expect(screen.queryByText('Get started for free')).toBeNull();
  });

  it('flags still loading: never the /start link early', () => {
    ready = false;
    view();
    expect(screen.queryByRole('link', { name: 'Get started for free' })).toBeNull();
    // /become-a-host shows Google at once (2026-12-26): that signup works whichever way the flag lands.
    if (_n === 'BecomeAHost') expect(screen.getByRole('button', { name: /continue with google/i })).toBeTruthy();
    else expect(screen.queryByRole('button', { name: /continue with google/i })).toBeNull();
  });

  it('flag on: link to /start, no Google signup button, LinkedIn kept', () => {
    flags = { onboarding_v2: true };
    view();
    const a = screen.getByRole('link', { name: "Get started for free" });
    expect(a.getAttribute('href')).toBe('/start');
    expect(screen.queryByRole('button', { name: /continue with google/i })).toBeNull();
    expect(screen.getByRole('button', { name: /linkedin/i })).toBeTruthy();
  });
});
