import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ getTithiStats: vi.fn(), getTithiBadges: vi.fn(), getAuthorActivity: vi.fn() }));
vi.mock('../../../services/communityApi', async (orig) => ({ ...(await orig()), ...api }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../../components/common/Seo', () => ({ default: () => null }));

import ContributorTithi from '../ContributorTithi';
import AgentTithi from '../../AgentTithi';

const ME = 'a61f8d7d-0000-4000-8000-000000000000';
const author = { id: ME, display_name: 'Tithi', avatar_url: null, role: 'host', badge: 'staff', profile_url: '/agent-tithi' };
const post = (n) => ({
  id: `p${n}`, kind: 'post', slug: `p-${n}`, url: `/community/p/p-${n}`, title: `Real post ${n}`, body: `Real post ${n}, right up until launch.`,
  author, status: 'visible', created_at: '2026-12-24T02:56:42Z', like_count: 0, comment_count: 0, save_count: 0, media: [], collaborators: [],
});
const replies = [
  { id: 'c1', body: 'Welcome in!', created_at: '2026-12-23T10:00:00Z', parent: { title: 'Good afternoon', url: '/community/p/good-afternoon' } },
  { id: 'c1b', body: 'Welcome in!', created_at: '2026-12-23T09:00:00Z', parent: { title: 'Another', url: '/community/p/another' } },
  { id: 'c2', body: 'Glad it worked.', created_at: '2026-12-22T10:00:00Z', parent: null },
];
const badges = [
  { id: 'b1', slug: 'google-verified', name: 'Google Verified', description: 'Signed up with Google.', image_url: '/brand/badges/google-verified.svg' },
  { id: 'b2', slug: 'team-member-of-meeticulous', name: 'Team Member of Meeticulous', description: 'On the team.', image_url: '/brand/badges/team-member.svg' },
];
const show = (Page = ContributorTithi) => render(<MemoryRouter><Page /></MemoryRouter>);
const tab = (name) => userEvent.click(screen.getByRole('tab', { name }));

beforeEach(() => {
  api.getTithiStats.mockReset().mockResolvedValue({ id: ME, posts: 1470, replies: 139 });
  api.getTithiBadges.mockReset().mockResolvedValue({ badges });
  api.getAuthorActivity.mockReset().mockResolvedValue({ posts: [1, 2, 3, 4, 5, 6, 7].map(post), comments: replies });
});

test('real counts, on the tabs and in her card', async () => {
  show();
  expect(await screen.findByRole('tab', { name: /Posts 1,470/ })).toBeTruthy();
  expect(screen.getByRole('tab', { name: /Replies 139/ })).toBeTruthy();
  expect(within(screen.getByTestId('tithi-counts')).getByText('1,470')).toBeTruthy();
});

test('on a phone only the open tab keeps its words; the others are icons that still have a name', async () => {
  show();
  const iconOnly = (name) => screen.getByRole('tab', { name }).querySelector('.max-sm\\:sr-only') !== null;
  expect([/Posts/, /Replies/, /Badges/, /About/].map(iconOnly)).toEqual([false, true, true, true]);
  await tab(/Replies/);
  expect([/Posts/, /Replies/, /Badges/, /About/].map(iconOnly)).toEqual([true, false, true, true]);
  screen.getAllByRole('tab').forEach((t) => expect(t.querySelector('svg')).toBeTruthy());
});

test('her newest real posts, five first, the rest on request', async () => {
  show();
  expect(await screen.findAllByTestId('item-card')).toHaveLength(5);
  expect(api.getAuthorActivity).toHaveBeenCalledWith(ME);
  // A post's title is not printed on its card, so the words it shares with the body must stay.
  expect(screen.getByText('Real post 1, right up until launch.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Show more posts' }));
  expect(screen.getAllByTestId('item-card')).toHaveLength(7);
  expect(screen.queryByRole('button', { name: 'Show more posts' })).toBeNull();
});

test('her replies link to the post they answer when it is still there, and the same words show once', async () => {
  show();
  await screen.findAllByTestId('item-card');
  await tab(/Replies/);
  expect(screen.getByRole('link', { name: /Welcome in!/ }).getAttribute('href')).toBe('/community/p/good-afternoon');
  expect(screen.getByText('Glad it worked.').closest('a')).toBeNull();
});

test('the badges she has really earned, each opening its own page', async () => {
  show();
  const link = await screen.findByRole('link', { name: 'Google Verified' });
  expect(link.getAttribute('href')).toBe('/badges/google-verified');
  await tab(/Badges 2/);
  expect(screen.getByText('On the team.')).toBeTruthy();
});

test('counts and posts that cannot be read: no numbers, and it says so', async () => {
  api.getTithiStats.mockRejectedValue(new Error('down'));
  api.getTithiBadges.mockRejectedValue(new Error('down'));
  show();
  expect(await screen.findByText(/couldn.t load/i)).toBeTruthy();
  expect(screen.queryByTestId('tithi-counts')).toBeNull();
  expect(screen.getByRole('tab', { name: 'Posts' })).toBeTruthy();
});

test('posts that cannot be read leave the counts alone', async () => {
  api.getAuthorActivity.mockRejectedValue(new Error('down'));
  show();
  expect(await screen.findByText(/couldn.t load/i)).toBeTruthy();
  expect(screen.getByTestId('tithi-counts')).toBeTruthy();
});

test('both of her addresses say she is an AI, promise no hours, and say who gets a tip', async () => {
  for (const Page of [ContributorTithi, AgentTithi]) {
    const { container, unmount } = show(Page);
    await screen.findAllByTestId('item-card');
    expect(container.textContent).toMatch(/\bAI community manager\b/);
    expect(container.textContent).toMatch(/tip goes to the Meeticulous team/);
    expect(container.textContent).not.toMatch(/straight to their UPI/);
    await tab(/About/);
    expect(container.textContent).not.toMatch(/same day|office hours|the person who/i);
    unmount();
  }
});
