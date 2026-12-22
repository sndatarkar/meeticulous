import { beforeEach, expect, test, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const auth = { user: null, mode: 'hosting', setMode: vi.fn(), logout: vi.fn() };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../../services/api', () => ({ getNotifications: vi.fn(), markLinkShared: vi.fn() }));
vi.mock('../../../services/communityApi', () => ({ getTags: vi.fn() }));
import { getNotifications } from '../../../services/api';
import { getTags } from '../../../services/communityApi';
import CommunityNavbar from '../CommunityNavbar';

const Where = () => { const l = useLocation(); return <output data-testid="url">{l.pathname + l.search}</output>; };
const setup = async (path = '/community', props = {}) => {
  render(<MemoryRouter initialEntries={[path]}><CommunityNavbar active="feed" spaces={[{ key: 'help', name: 'Help' }]} {...props} /><Where /></MemoryRouter>);
  await act(async () => {});
};
const url = () => screen.getByTestId('url').textContent;
const host = { id: 'h1', role: 'host', is_host: true, name: 'Asha', username: 'asha' };

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null; auth.mode = 'hosting';
  getTags.mockResolvedValue({ tags: [{ tag: 'pricing', name: 'Pricing', count: 24 }, { tag: 'growth', name: 'Growth', count: 1 }] });
  getNotifications.mockResolvedValue({ data: { notifications: [
    { type: 'COMMUNITY_REPLY', read_at: null }, { type: 'COMMUNITY_MENTION', read_at: '2026-01-01' }, { type: 'BOOKING_NEW', read_at: null },
  ] } });
});

test('logged out: Sign in comes back here, Join Circle, no composer in the top bar', async () => {
  await setup();
  expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login?redirect=%2Fcommunity');
  expect(screen.getByRole('link', { name: 'Join Circle' }).getAttribute('href')).toBe('/become-a-host');
  expect(screen.queryByRole('link', { name: 'Add post' })).toBeNull();
});

test('search opens results in the feed', async () => {
  await setup('/community/alerts');
  const box = screen.getByRole('searchbox', { name: 'Search the community' });
  fireEvent.change(box, { target: { value: ' no shows & fees ' } });
  fireEvent.submit(box.closest('form'));
  expect(url()).toBe('/community?q=no%20shows%20%26%20fees');
});

test('signed in: real unread community count, topics popover and the shared menu', async () => {
  auth.user = host;
  await setup();
  expect((await screen.findAllByRole('link', { name: 'Alerts, 1 unread' })).length).toBe(2); // top bar + bottom bar
  expect(screen.getByRole('link', { name: 'Add post' }).getAttribute('href')).toBe('/community/new');
  expect(screen.getByRole('button', { name: 'Profile menu' })).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Topics' })[0]);
  const topics = within(screen.getByRole('group', { name: 'Topics' }));
  fireEvent.click(topics.getByRole('link', { name: /Pricing\s*24 posts/ }));
  expect(url()).toBe('/community?topic=pricing');
});

test('the audience choice is shared by the bar and the phone sheet, and pins are kept', async () => {
  await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Hosts' }));
  fireEvent.click(screen.getByRole('button', { name: /^Showing Hosts/ }));
  const sheet = within(await screen.findByRole('dialog', { name: 'Filter & pin topics' }));
  expect(sheet.getByRole('button', { name: 'Hosts' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(sheet.getByRole('button', { name: 'Pin Growth' }));
  expect(JSON.parse(localStorage.getItem('community:rail'))).toEqual({ pins: ['growth'], audience: 'hosts' });
  expect(sheet.getByRole('link', { name: 'Help' }).getAttribute('href')).toBe('/community/s/help'); // spaces stay reachable on phones
});

test('phone profile sheet switches role to /user and can sign out', async () => {
  auth.user = host;
  await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
  let sheet = within(await screen.findByRole('dialog', { name: 'Asha' }));
  expect(sheet.getByRole('link', { name: 'Open Host Dashboard' }).getAttribute('href')).toBe('/dashboard');
  fireEvent.click(sheet.getByRole('button', { name: 'Sign Out' }));
  expect(auth.logout).toHaveBeenCalledOnce();
  fireEvent.click(sheet.getByRole('button', { name: 'Switch to Guest' }));
  expect(auth.setMode).toHaveBeenCalledWith('traveling');
  expect(url()).toBe('/user');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('the phone "+" works on pages that bring no composer', async () => {
  await setup('/community/alerts', { active: 'alerts' });
  fireEvent.click(screen.getByRole('button', { name: 'Add post' }));
  expect(url()).toBe('/login?redirect=%2Fcommunity%2Falerts');
});
