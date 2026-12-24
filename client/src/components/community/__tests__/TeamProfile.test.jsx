import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ getTeamMonth: vi.fn(), getTeamBadges: vi.fn() }));
vi.mock('../../../services/communityApi', async (orig) => ({ ...(await orig()), ...api }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../common/Seo', () => ({ default: () => null }));

import ContributorShubham from '../../../pages/community/ContributorShubham';
import ContributorTithi from '../../../pages/community/ContributorTithi';
import AgentTithi from '../../../pages/AgentTithi';

const december = {
  month: '2026-12', total: { posts: 475, replies: 139 },
  days: [
    { day: 9, posts: 1, replies: 0, items: [{ kind: 'post', text: 'Every badge now has its own page', url: '/community/p/badges' }] },
    { day: 23, posts: 30, replies: 1, items: [
      { kind: 'post', text: 'Replies just got a lot easier to follow', url: '/community/p/replies' },
      { kind: 'reply', text: 'Welcome in!', url: '/community/t/hello' }] },
  ],
};
const badges = [
  { id: 'b1', slug: 'google-verified', name: 'Google Verified', image_url: '/g.svg', earned_at: '2026-11-03T10:00:00Z' },
  { id: 'b2', slug: 'team-member-of-meeticulous', name: 'Team Member of Meeticulous', image_url: '/t.svg', earned_at: '2026-12-16T10:00:00Z' },
];
const show = (Page = ContributorTithi) => render(<MemoryRouter><Page /></MemoryRouter>);

beforeEach(() => {
  api.getTeamMonth.mockReset().mockImplementation(async (slug, month) => (!month || month === '2026-12' ? december : { ...december, month, days: [] }));
  api.getTeamBadges.mockReset().mockResolvedValue({ badges });
});

test('both of Tithi’s addresses open by saying she is an AI, and say who gets a tip', async () => {
  for (const Page of [ContributorTithi, AgentTithi]) {
    const { container, unmount } = show(Page);
    expect(await screen.findByRole('heading', { name: 'You’re talking to an AI.' })).toBeTruthy();
    expect(container.querySelector('.tp-port').textContent).toBe('TithiAICommunity Manager');
    expect(container.textContent).toMatch(/A tip goes to the Meeticulous team/);
    expect(container.textContent).not.toMatch(/straight to their UPI/);
    unmount();
  }
});

test('the founder’s page says it is a person, with no AI label', async () => {
  const { container } = show(ContributorShubham);
  expect(await screen.findByRole('heading', { name: 'You’re talking to the person who builds it.' })).toBeTruthy();
  expect(container.querySelector('.tp-port').textContent).toBe('Shubham DatarkarFounder');
  expect(api.getTeamMonth).toHaveBeenCalledWith('sndatarkar', null);
});

test('the support box is on both pages: amounts, a QR code and the UPI ID', async () => {
  for (const [Page, heading] of [[ContributorTithi, 'Support Tithi'], [ContributorShubham, 'Buy me a chai']]) {
    const { container, unmount } = show(Page);
    const box = container.querySelector('#support');
    expect(within(box).getByRole('heading', { name: heading })).toBeTruthy();
    expect(within(box).getByRole('group', { name: 'Tip amount' })).toBeTruthy();
    expect(box.querySelector('figure svg')).toBeTruthy();
    expect(within(box).getByText('8637758344@ybl')).toBeTruthy();
    expect(within(box).queryByText('Change recipient UPI ID')).toBeNull(); // visitors can't redirect a tip
    await screen.findByRole('button', { name: /23 December/ });
    unmount();
  }
});

test('their month: real days open to real posts, and the rest is counted', async () => {
  show();
  const day = await screen.findByRole('button', { name: '23 December, 30 posts, 1 reply' });
  expect(day.getAttribute('aria-pressed')).toBe('true'); // the latest day is open
  expect(screen.getByRole('link', { name: 'Replies just got a lot easier to follow' }).getAttribute('href')).toBe('/community/p/replies');
  expect(screen.getByRole('link', { name: '“Welcome in!”' }).getAttribute('href')).toBe('/community/t/hello');
  expect(screen.getByText('and 29 more')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: '9 December, 1 post' }));
  expect(screen.getByRole('link', { name: 'Every badge now has its own page' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^10 December/ })).toBeNull(); // a quiet day is not a button
});

test('going back a month stops where they started', async () => {
  show();
  await screen.findByRole('heading', { name: 'Tithi’s December' });
  await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(await screen.findByText('Nothing posted in November.')).toBeTruthy();
  expect(api.getTeamMonth).toHaveBeenLastCalledWith('tithi', '2026-11');
  expect(screen.getByRole('button', { name: 'Previous month' }).disabled).toBe(true);
});

test('a month or badges that cannot be read: it says so, and the rest of the page stands', async () => {
  api.getTeamMonth.mockRejectedValue(new Error('down'));
  api.getTeamBadges.mockRejectedValue(new Error('down'));
  show();
  expect(await screen.findByText(/couldn.t load/i)).toBeTruthy();
  expect(screen.queryByText('Badges earned')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Support Tithi' })).toBeTruthy();
});

test('badges link to their page, except the staff badge, which has none', async () => {
  show();
  expect((await screen.findByRole('link', { name: /Google Verified/ })).getAttribute('href')).toBe('/badges/google-verified');
  expect(screen.getByText(/Team Member of Meeticulous/).closest('a')).toBeNull();
});

test('who to ask: money goes to Help, never to the AI', async () => {
  show();
  expect(screen.getByRole('link', { name: 'Open Help chat' }).getAttribute('href')).toBe('/help?view=chat');
  await userEvent.click(screen.getByRole('button', { name: 'I have an idea for Meeticulous' }));
  expect(screen.getByRole('link', { name: 'Meet Shubham' }).getAttribute('href')).toBe('/community/sndatarkar');
  await screen.findByRole('button', { name: /23 December/ });
});

test('writing to the founder opens the message box', async () => {
  show(ContributorShubham);
  await userEvent.click(screen.getAllByRole('button', { name: 'Message Shubham' })[0]);
  expect(screen.getByRole('dialog', { name: 'Message Shubham' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Send' }).disabled).toBe(true);
});
