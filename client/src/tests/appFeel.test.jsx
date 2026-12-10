import { act, render, screen, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Link, useLocation } from 'react-router-dom';

const auth = { user: { id: 'g1', is_host: false } };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../hooks/usePushState', () => ({ default: () => ({ kind: 'unsupported', state: 'idle' }) }));
vi.mock('../hooks/useIsMobile', () => ({ default: () => true }));
const push = { ios: false, standalone: false };
vi.mock('../utils/push', () => ({ isIos: () => push.ios, isStandalone: () => push.standalone }));

import useViewTransitionLinks from '../hooks/useViewTransitionLinks';
import InstallPrompt, { VISITS_KEY } from '../components/common/InstallPrompt';

function Where() { return <p data-testid="where">{useLocation().pathname}</p>; }
function TransitionApp() {
  useViewTransitionLinks();
  return (<><Link to="/pricing">Pricing</Link><Link to="/dashboard">Console</Link><Where /></>);
}

describe('page transitions', () => {
  afterEach(() => { delete document.startViewTransition; });

  it('replays a site link inside startViewTransition', async () => {
    document.startViewTransition = vi.fn((cb) => { cb(); return {}; });
    render(<MemoryRouter initialEntries={['/']}><TransitionApp /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByText('Pricing')); });
    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('where').textContent).toBe('/pricing');
  });

  it('leaves console links to the dashboards own transition', async () => {
    document.startViewTransition = vi.fn((cb) => { cb(); return {}; });
    render(<MemoryRouter initialEntries={['/']}><TransitionApp /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByText('Console')); });
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(screen.getByTestId('where').textContent).toBe('/dashboard');
  });

  it('is a plain navigation where the API is missing', async () => {
    render(<MemoryRouter initialEntries={['/']}><TransitionApp /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByText('Pricing')); });
    expect(screen.getByTestId('where').textContent).toBe('/pricing');
  });
});

describe('InstallPrompt', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
    push.ios = false; push.standalone = false;
    auth.user = { id: 'g1', is_host: false };
  });
  afterEach(() => { vi.useRealTimers(); });

  const fireInstallEvent = () => {
    const e = new Event('beforeinstallprompt');
    e.prompt = vi.fn();
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    act(() => { window.dispatchEvent(e); });
    return e;
  };

  it('stays quiet on the first visit', () => {
    fireInstallEvent();
    render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers one-tap install from the second visit on Android', async () => {
    localStorage.setItem(VISITS_KEY, '1');
    const e = fireInstallEvent();
    render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Install app' })); });
    expect(e.prompt).toHaveBeenCalled();
  });

  it('shows Add to Home Screen steps to iPhone guests, but not hosts (PushPrompt has them)', () => {
    push.ios = true;
    localStorage.setItem(VISITS_KEY, '1');
    const { unmount } = render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
    unmount();
    sessionStorage.clear();
    auth.user = { id: 'h1', is_host: true };
    render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('never shows inside the installed app, and Not now snoozes it', () => {
    push.ios = true;
    localStorage.setItem(VISITS_KEY, '1');
    push.standalone = true;
    const { unmount } = render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    push.standalone = false;
    const r = render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    r.unmount();
    render(<InstallPrompt />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
