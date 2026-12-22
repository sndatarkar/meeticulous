import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = { user: null, mode: 'hosting', setMode: vi.fn(), logout: vi.fn() };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../../services/api', () => ({ markLinkShared: vi.fn() }));
import DashboardAccount from '../DashboardAccount';
import PublicAccountMenu from '../PublicAccountMenu';

const host = { id: 'h1', role: 'host', is_host: true, name: 'Asha', username: 'asha', plan: 'free' };
const open = (props) => {
  render(<MemoryRouter><DashboardAccount {...props} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Profile menu' }));
};
const href = (name) => screen.getByRole('link', { name }).getAttribute('href');
beforeEach(() => { vi.clearAllMocks(); auth.user = host; auth.mode = 'hosting'; });

describe('the shared account menu', () => {
  it('sends a host to the guest space at /user, not a missing page', () => {
    open();
    expect(href('Switch to Guest')).toBe('/user');
    expect(screen.getByText('Free')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Switch to Guest' }));
    expect(auth.setMode).toHaveBeenCalledWith('traveling');
  });

  it('never says "Not verified" when the session does not know; it offers Verification', () => {
    open();
    expect(screen.queryByText(/not verified/i)).toBeNull();
    expect(href(/^Verification/)).toBe('/dashboard/kyc');
  });

  it('says Verified only for a verified host', () => {
    auth.user = { ...host, is_verified: true };
    open();
    expect(screen.getByText('Verified')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Verification/ })).toBeNull();
  });

  it('lets a host in guest mode switch back, and offers hosting to a plain guest', () => {
    auth.mode = 'traveling';
    open();
    fireEvent.click(screen.getByRole('link', { name: 'Switch to Host Dashboard' }));
    expect(auth.setMode).toHaveBeenCalledWith('hosting');
  });

  it('offers Become a Host to a plain guest', () => {
    auth.user = { id: 'g1', role: 'user', name: 'Aarav' };
    open();
    expect(href('Become a Host')).toBe('/become-a-host');
    expect(screen.queryByText(/Switch to Host/)).toBeNull();
  });

  it('closes on Escape and gives focus back; dashboards sign out to the homepage', () => {
    open({ guest: false, signOutTo: '/' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Account' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Profile menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Profile menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(auth.logout).toHaveBeenCalledWith({ to: '/' });
  });

  it('is a Sign in link on host pages for logged-out visitors', () => {
    auth.user = null;
    render(<MemoryRouter><PublicAccountMenu /></MemoryRouter>);
    expect(href('Sign in')).toBe('/login');
  });
});

it('navigation chrome uses flat fills: no gradients, no blur', () => {
  for (const f of ['common/DashboardAccount', 'common/DashboardLayoutV2', 'common/MobileHostNav', 'common/UpgradeWallet', 'common/WhatsNew', 'community/CommunityNavbar']) {
    expect(readFileSync(`src/components/${f}.jsx`, 'utf8'), f).not.toMatch(/gradient|backdrop-blur|blur-/);
  }
});
