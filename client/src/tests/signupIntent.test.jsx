// B9 signup conversion: the hero's typed handle and the "Go Pro" plan intent
// both survive the OAuth round-trip via sessionStorage.
import { render, screen, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

// Flags settled, onboarding_v2 off: the Google signup flow these tests cover.
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: {}, on: () => true, ready: true }) }));
vi.mock('../services/api', () => ({ getOnboardingStatus: vi.fn() }));
const mockUser = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser(), loading: false, startVendorGoogleAuth: vi.fn() }),
}));
vi.mock('../components/ContinueWithLinkedIn', () => ({
  default: () => null,
  useLinkedinEnabled: () => false,
}));
vi.mock('../components/common/Seo', () => ({ default: () => null }));
vi.mock('../components/auth/AuthBrandPanel', () => ({ default: () => null }));
vi.mock('../components/auth/AuthMobilePattern', () => ({ default: () => null }));

import { getOnboardingStatus } from '../services/api';
import ProtectedRoute from '../components/common/ProtectedRoute';
import BecomeAHost from '../pages/BecomeAHost';
import { saveHeroSlug, peekHeroSlug, takeHeroSlug } from '../utils/heroSlug';
import { savePlanIntent, peekPlanIntent } from '../utils/planIntent';

const Where = () => { const l = useLocation(); return <div data-testid="at">{l.pathname + l.search}</div>; };

beforeEach(() => { sessionStorage.clear(); vi.clearAllMocks(); });

describe('hero slug (UX-001)', () => {
  test('save sanitises, peek keeps, take consumes', () => {
    saveHeroSlug('Priya Yoga!');
    expect(peekHeroSlug()).toBe('priyayoga');
    expect(peekHeroSlug()).toBe('priyayoga');
    expect(takeHeroSlug()).toBe('priyayoga');
    expect(peekHeroSlug()).toBe('');
  });

  test('/become-a-host shows the stashed handle after an OAuth bounce (no router state)', () => {
    mockUser.mockReturnValue(null);
    saveHeroSlug('priya-yoga');
    render(<MemoryRouter initialEntries={['/become-a-host']}><BecomeAHost /></MemoryRouter>);
    expect(screen.getByText('meeticulous.com/priya-yoga')).toBeTruthy();
  });
});

describe('Go Pro plan intent (UX-002)', () => {
  test('only known plan keys are stored', () => {
    savePlanIntent('enterprise');
    expect(peekPlanIntent()).toBeNull();
    savePlanIntent('premium');
    expect(peekPlanIntent()).toBe('premium');
  });

  test('signed-out visitor: ?plan=premium is stashed on the signup page', () => {
    mockUser.mockReturnValue(null);
    render(<MemoryRouter initialEntries={['/become-a-host?plan=premium']}><BecomeAHost /></MemoryRouter>);
    expect(peekPlanIntent()).toBe('premium');
  });

  const renderApp = (path) => render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/become-a-host" element={<BecomeAHost />} />
        <Route path="/dashboard" element={<ProtectedRoute><div data-testid="home" /></ProtectedRoute>} />
        <Route path="/dashboard/upgrade" element={<Where />} />
        <Route path="/vendor-register/:slug/claim" element={<div data-testid="onboarding" />} />
      </Routes>
    </MemoryRouter>
  );

  test('signed-in host: Go Pro lands on the upgrade page with Pro preselected', async () => {
    mockUser.mockReturnValue({ role: 'host', is_host: true });
    getOnboardingStatus.mockResolvedValue({ data: { isComplete: true } });
    renderApp('/become-a-host?plan=premium');
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe('/dashboard/upgrade?plan=premium'));
  });

  test('new host mid-onboarding is not diverted, and the intent survives', async () => {
    mockUser.mockReturnValue({ role: 'host' });
    getOnboardingStatus.mockResolvedValue({ data: { stepCompleted: 1, isComplete: false, slug: 'me' } });
    savePlanIntent('premium');
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByTestId('onboarding')).toBeTruthy());
    expect(peekPlanIntent()).toBe('premium');
  });

  test('no intent: /dashboard renders as before', async () => {
    mockUser.mockReturnValue({ role: 'host' });
    getOnboardingStatus.mockResolvedValue({ data: { isComplete: true } });
    renderApp('/dashboard');
    await waitFor(() => expect(screen.getByTestId('home')).toBeTruthy());
  });
});
