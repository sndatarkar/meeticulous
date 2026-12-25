import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const { getBadgeIndex, getBadgePage, auth } = vi.hoisted(() => ({ getBadgeIndex: vi.fn(), getBadgePage: vi.fn(), auth: { user: null } }));
vi.mock('../../services/api', () => ({ getBadgeIndex, getBadgePage }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));

import BadgesIndex from './BadgesIndex';
import BadgeDetail from './BadgeDetail';

const seo = { title: 'T', description: 'D', canonical: 'https://meeticulous.com/badges', robots: 'index,follow', collection: {}, faq: {}, breadcrumb: {} };
const badge = (slug, over = {}) => ({ slug, name: slug, image_url: null, rarity: 'rare', manual: false, group: 'Trust', how: 'How', holders: 0, faces: [], lead: 'Lead', cta: 'Connect LinkedIn', steps: ['One'], why: 'Why', faqs: [{ q: 'Q?', a: 'A.' }], ...over });
const holder = (place, username) => ({ place, username, name: username, profile_image: null, profession: 'Coach', city: 'Nagpur', earned_on: '4 Nov 2026' });
const detail = (b, names) => getBadgePage.mockResolvedValue({ data: { badge: { ...b, holders: names.length }, holders: names.map((n, i) => holder(i + 1, n)), related: [], seo } });
const open = () => render(
  <MemoryRouter initialEntries={['/badges/linkedin-verified']}><Routes><Route path="/badges/:slug" element={<BadgeDetail />} /></Routes></MemoryRouter>,
);

beforeEach(() => { auth.user = null; vi.clearAllMocks(); });

describe('/badges', () => {
  it('filters by group and links each badge to its page', async () => {
    getBadgeIndex.mockResolvedValue({ data: { badges: [badge('alpha'), badge('beta', { group: 'Quality' })], groups: ['Trust', 'Quality'], faqs: [{ q: 'Q?', a: 'A.' }], seo } });
    render(<MemoryRouter><BadgesIndex /></MemoryRouter>);
    expect((await screen.findByRole('link', { name: /alpha/ })).getAttribute('href')).toBe('/badges/alpha');
    fireEvent.click(screen.getByRole('button', { name: /Quality/ }));
    expect(screen.queryByRole('link', { name: /alpha/ })).toBeNull();
    expect(screen.getByRole('link', { name: /beta/ })).toBeTruthy();
  });
});

describe('/badges/:slug', () => {
  it('podium holds the first three, the table holds everyone, and the next place is offered', async () => {
    detail(badge('linkedin-verified'), ['asha', 'ravi', 'meera', 'zoya']);
    const { container } = open();
    await screen.findByText('First three to earn it');
    expect([...container.querySelectorAll('.bdp-pod__name')].map((n) => n.textContent)).toEqual(['asha', 'ravi', 'meera']);
    expect(within(screen.getByRole('table')).getAllByRole('link')).toHaveLength(4);
    expect(screen.getByText('You could be number 5.')).toBeTruthy();
  });

  it('shows the count behind the rarity, and copes with an older answer that has no total', async () => {
    const names = ['asha', 'ravi', 'meera', 'zoya', 'kabir', 'isha', 'om'];
    detail(badge('linkedin-verified', { hosts: 14, rarity: 'uncommon' }), names);
    const first = open();
    expect(await screen.findByText('7 of 14 hosts (50%)')).toBeTruthy();
    expect(screen.getByText('Uncommon')).toBeTruthy();
    first.unmount();
    detail(badge('linkedin-verified', { hosts: 150 }), ['asha']);
    const second = open();
    expect(await screen.findByText('1 of 150 hosts (under 1%)')).toBeTruthy();
    second.unmount();
    detail(badge('linkedin-verified'), names);
    open();
    expect(await screen.findByText('7 hosts')).toBeTruthy();
  });

  it('nobody yet: three open places and no table', async () => {
    detail(badge('linkedin-verified'), []);
    open();
    expect(await screen.findAllByText('Open place')).toHaveLength(3);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('First place is open.')).toBeTruthy();
  });

  it('a signed-in host goes to their own badge page, and a holder sees their place', async () => {
    auth.user = { role: 'host', username: 'newbie' };
    detail(badge('linkedin-verified'), ['asha']);
    const first = open();
    expect((await screen.findByRole('link', { name: 'Connect LinkedIn' })).getAttribute('href')).toBe('/dashboard/grow/badges/linkedin-verified');
    first.unmount();
    auth.user = { role: 'host', username: 'asha' };
    open();
    expect(await screen.findByText('You are number 1.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Connect LinkedIn' })).toBeNull();
  });

  it('a team pick never offers an earn button', async () => {
    auth.user = { role: 'host', username: 'x' };
    detail(badge('vendor-of-the-month', { manual: true, cta: null }), []);
    open();
    expect(await screen.findByText('Our team picks this one.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Connect LinkedIn' })).toBeNull();
  });
});
