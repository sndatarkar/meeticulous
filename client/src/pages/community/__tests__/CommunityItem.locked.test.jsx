import { render, screen } from '@testing-library/react';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let user = null;
vi.mock('../../../services/communityApi', () => ({ getItem: vi.fn(), getComments: vi.fn() }));
vi.mock('../../../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: {} }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('../../../components/common/Seo', () => ({ default: () => null }));
vi.mock('../CommunityLayout', () => ({ default: ({ children }) => <div>{children}</div>, ListStatus: () => null, TITLE_SUFFIX: '', flat: (s) => s || '' }));

import { getItem } from '../../../services/communityApi';
import CommunityItem from '../CommunityItem';

const item = {
  id: 'p1', url: '/community/t/x', kind: 'thread', title: 'Growth numbers', status: 'visible', body: '', media: [], comment_count: 18,
  like_count: 0, created_at: '2026-12-01T10:00:00Z', viewer: {}, author: { id: 'h1', display_name: 'Mina', role: 'host', profile_url: '/mina' },
};
const locked = { ...item, locked: true, teaser: 'How we grew', lock: { audience: 'tier', tier_name: 'Pro', tier_price_inr: 99 } };
const open = async (it) => {
  getItem.mockResolvedValue({ item: it, space: null, comments: [], next_comment_cursor: null });
  const { container } = render(<MemoryRouter initialEntries={['/community/t/x']}><Routes><Route path="/community/t/:slug" element={<CommunityItem />} /></Routes></MemoryRouter>);
  await screen.findByRole('article');
  return container;
};
beforeEach(() => { vi.clearAllMocks(); user = null; });

it('locked, logged out: offers members a way in, and never claims there are no replies', async () => {
  await open(locked);
  expect(screen.queryByText('No replies yet.')).toBeNull();
  expect(screen.queryByRole('heading', { name: '18 replies' })).toBeNull();
  expect(screen.queryByText('Log in to reply')).toBeNull();
  expect(screen.getByText(/Already a member\?/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login?redirect=%2Fcommunity%2Ft%2Fx');
});

it('locked, logged in without access: no reply box the server would refuse', async () => {
  user = { id: 'me', name: 'Me' };
  const page = await open(locked);
  expect(page.querySelector('textarea')).toBeNull();
  expect(screen.queryByText('No replies yet.')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Log in' })).toBeNull();
  expect(screen.getByText('Replies are for members.')).toBeInTheDocument();
});

it('an open post with no replies still says so, and still offers to log in and reply', async () => {
  await open({ ...item, comment_count: 0 });
  expect(screen.getByText('No replies yet.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log in to reply' })).toBeInTheDocument();
});
