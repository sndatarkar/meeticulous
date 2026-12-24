import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ getServiceBySlug: vi.fn(), getAvailableSlots: vi.fn(), getBookedSlots: vi.fn(), subscribeNewsletter: vi.fn() }));
vi.mock('../services/api', () => api);

import Links from '../pages/links/Links';
import { buildCells, clock, twoDays } from '../pages/links/slotDays';
import { FEEDS } from '../pages/links/linksData';
import { BLOG_POSTS } from '../data/blogPosts';

const [today, tomorrow] = twoDays();
const slotsFor = (map) => api.getAvailableSlots.mockImplementation((h, s, date) => Promise.resolve({ data: { slots: map[date] || [] } }));
const renderPage = () => render(<MemoryRouter><Links /></MemoryRouter>);

beforeEach(() => {
  api.getServiceBySlug.mockResolvedValue({ data: { host: { id: 'h' }, service: { id: 's', duration: 30, price: 0 } } });
  api.getBookedSlots.mockResolvedValue({ data: [] });
  slotsFor({});
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('slot days', () => {
  it('uses the calendar day in India, not the visitor’s', () => {
    const [a, b] = twoDays(Date.parse('2026-12-23T20:00:00Z')); // 01:30 on the 24th in India
    expect([a.dateStr, b.dateStr]).toEqual(['2026-12-24', '2026-12-25']);
  });

  it('merges booked times in order, drops past ones and links open ones to the right instant', () => {
    const { cells, openCount } = buildCells({
      dateStr: '2026-12-24', now: Date.parse('2026-12-24T04:00:00Z'), // 09:30 IST
      open: ['11:00', '10:00'],
      booked: [{ scheduled_at: '2026-12-24T05:00:00Z' }, { scheduled_at: '2026-12-24T03:00:00Z' }], // 10:30, 08:30 IST
    });
    expect(cells.map((c) => [c.time, c.open])).toEqual([['10:00', true], ['10:30', false], ['11:00', true]]);
    expect(cells[0].iso).toBe('2026-12-24T04:30:00.000Z');
    expect(openCount).toBe(2);
  });

  it('never hides the only open time behind a run of booked ones', () => {
    const booked = Array.from({ length: 8 }, (_, i) => ({ scheduled_at: `2026-12-24T${String(4 + i).padStart(2, '0')}:30:00Z` }));
    const { cells } = buildCells({ dateStr: '2026-12-24', now: 0, open: ['18:00'], booked });
    expect(cells).toHaveLength(6);
    expect(cells.some((c) => c.open)).toBe(true);
  });

  it('writes 12-hour times', () => expect(['00:30', '12:00', '17:30'].map(clock)).toEqual(['12:30 AM', '12:00 PM', '5:30 PM']));
});

describe('/links', () => {
  it('opens on the first day with times and reserves the picked one', async () => {
    slotsFor({ [tomorrow.dateStr]: ['10:00', '10:30'] });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: '10:30 AM' }));
    const href = screen.getByRole('link', { name: /Reserve Tomorrow · 10:30 AM/ }).getAttribute('href');
    expect(decodeURIComponent(href)).toBe(`/team/booking/book-a-demo-for-meeticulous?slot=${tomorrow.dateStr}T05:00:00.000Z`);
    expect(screen.getByText('Open for demos tomorrow')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Today/ }));
    expect(screen.getByText('No open times today.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See all times' }).getAttribute('href')).toBe('/team/booking/book-a-demo-for-meeticulous');
  });

  it('still shows open times when booked ones fail, and a way to book when everything fails', async () => {
    slotsFor({ [today.dateStr]: ['23:59'] });
    api.getBookedSlots.mockRejectedValue(new Error('down'));
    renderPage();
    expect(await screen.findByRole('button', { name: '11:59 PM' })).toBeTruthy();
    cleanup();
    api.getServiceBySlug.mockRejectedValue(new Error('down'));
    renderPage();
    expect(await screen.findByText(/Times didn’t load/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See all times' })).toBeTruthy();
  });

  it('opens a guide in a dialog that links to the post', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /How to get clients/ }));
    expect(screen.getByRole('dialog', { name: 'How to get clients' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Read the guide' }).getAttribute('href')).toBe('/blog/how-to-get-clients');
    await screen.findByText('No open times today.');
  });

  it('subscribes and confirms', async () => {
    api.subscribeNewsletter.mockResolvedValue({});
    renderPage();
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: ' a@b.co ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(screen.getByText(/You’re subscribed/)).toBeTruthy());
    expect(api.subscribeNewsletter).toHaveBeenCalledWith('a@b.co', { interest: 'links-page' });
  });

  it('only lists guides that exist, with their real reading time', () => {
    FEEDS.find((f) => f.key === 'guides').items.forEach((g) => {
      const post = BLOG_POSTS.find((p) => p.slug === g.slug);
      expect(post, g.slug).toBeTruthy();
      expect(g.foot).toBe(`${post.readMins} min read`);
    });
    expect(BLOG_POSTS.some((p) => p.slug === 'get-started-with-meeticulous')).toBe(true);
  });
});
