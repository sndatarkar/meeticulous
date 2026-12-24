import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ItemCard from '../ItemCard';
import { tierNames } from '../GatedPostCard';

const lock = { audience: 'tier', tier_name: 'Ultimate Member', tier_price_inr: 99, media_count: 1, read_minutes: 2, member_count: 140 };
const post = (over = {}, lockOver = {}) => ({
  id: 'p1', kind: 'thread', status: 'visible', locked: true, title: 'Reality check', teaser: 'Life is short.', body: '', media: [],
  comment_count: 18, created_at: new Date().toISOString(),
  author: { id: 'h1', display_name: 'Mina', role: 'host', profile_url: '/mina' }, lock: { ...lock, ...lockOver }, ...over,
});
// Through ItemCard, the way every page renders it.
const show = (over, lockOver) => render(<MemoryRouter><ItemCard item={post(over, lockOver)} /></MemoryRouter>);
const card = () => screen.getByTestId('item-card');

describe('tierNames', () => {
  it.each([
    ['Ultimate Member', 'Ultimate', 'Ultimate Member'],
    ['Inner circle members', 'Inner circle', 'Inner circle members'],
    ['Pro', 'Pro', 'Pro'],
    ['Members', 'Members', 'Members'],
    [null, 'Members only', 'Members only'],
  ])('%s', (tier_name, short, full) => {
    expect(tierNames({ audience: 'tier', tier_name })).toEqual({ short, full });
  });
  it('free subscribers', () => {
    expect(tierNames({ audience: 'free_subscribers' })).toEqual({ short: 'Free subscribers', full: 'Free subscribers' });
  });
});

describe('locked post card', () => {
  it('shows the hook, what is inside and the price, and never says "Member members"', () => {
    show();
    expect(screen.getByRole('article', { name: 'Members-only post' })).toBe(card());
    expect(screen.getByRole('heading', { name: 'Reality check' })).toBeInTheDocument();
    expect(card().textContent).toContain('Life is short.');
    expect(card().textContent).toContain('Ultimate Member · 2 min read · 1 photo');
    expect(card().textContent).toContain('140 members');
    expect(card().textContent).toContain('Full post · 18 replies · ₹99/mo');
    expect(card().textContent).not.toMatch(/member members/i);
  });

  it('a text-only post gets the text peek', () => {
    show({}, { media_count: 0 });
    expect(card().textContent).toContain('Continue reading · 2 min');
    expect(card().textContent).not.toContain('photo');
  });

  it('counts are worded for one and for many', () => {
    show({ comment_count: 1 }, { media_count: 3 });
    expect(card().textContent).toContain('3 photos');
    expect(card().textContent).toMatch(/1 reply /);
  });

  it('no replies: says nothing about them', () => {
    show({ comment_count: 0 });
    expect(card().textContent).toContain('Full post · ₹99/mo');
  });

  it.each([[2], [0], [null], [undefined]])('member count %s: names the tier instead of a small number', (member_count) => {
    show({}, { member_count });
    expect(card().textContent).toContain('Exclusive to Ultimate Member');
    expect(card().textContent).not.toMatch(/\d members/);
  });

  it('shows the count from three members', () => {
    show({}, { member_count: 3 });
    expect(card().textContent).toContain('3 members');
  });

  it('paid tier: the button opens the host membership page at that tier', () => {
    show();
    expect(screen.getByRole('link', { name: 'Unlock with Ultimate Member' })).toHaveAttribute('href', '/mina/membership?join=Ultimate%20Member');
  });

  it('free subscribers: subscribe free, no price', () => {
    show({}, { audience: 'free_subscribers', tier_name: null, tier_price_inr: null, member_count: 0 });
    expect(screen.getByRole('link', { name: 'Subscribe free' })).toHaveAttribute('href', '/mina/membership?join=free');
    expect(card().textContent).toContain('For free subscribers');
    expect(card().textContent).toContain('Full post · 18 replies · Free');
  });

  it('a free tier by name is free too, and opens that tier', () => {
    show({}, { tier_name: 'Friends', tier_price_inr: 0 });
    expect(screen.getByRole('link', { name: 'Subscribe free' })).toHaveAttribute('href', '/mina/membership?join=Friends');
    expect(card().textContent).not.toContain('₹');
  });

  it('tier unknown (the server could not read it): still a full card, with no price', () => {
    show({}, { tier_name: null, tier_price_inr: null, member_count: null });
    expect(screen.getByRole('link', { name: 'Join to unlock' })).toHaveAttribute('href', '/mina/membership');
    expect(card().textContent).toContain('Members only');
    expect(card().textContent).not.toContain('₹');
  });

  it('a tier nobody can join yet: no price and no promise to unlock, just the way to the membership page', () => {
    show({}, { tier_open: false, tier_price_inr: null, member_count: 0 });
    expect(screen.getByRole('link', { name: 'See membership' })).toHaveAttribute('href', '/mina/membership');
    expect(card().textContent).toContain('Exclusive to Ultimate Member');
    expect(card().textContent).toContain('Full post · 18 replies');
    expect(card().textContent).not.toMatch(/₹|Unlock|Free/);
  });

  it('an older server reply without the new details still renders', () => {
    show({ lock: { audience: 'tier', tier_name: 'Pro' } });
    expect(screen.getByRole('link', { name: 'Unlock with Pro' })).toBeInTheDocument();
    expect(card().textContent).not.toMatch(/undefined|NaN|null/);
  });

  it('the blurred parts are decoration: hidden from screen readers, with no post text in them', () => {
    const { container } = show({}, { media_count: 0 });
    const peek = container.querySelector('.mt-gated__prose');
    expect(peek).toHaveAttribute('aria-hidden', 'true');
    expect(peek.textContent).not.toContain('Life is short');
  });

  it('stripping the blur off a photo post only finds the joke picture', () => {
    const { container } = show();
    expect([...container.querySelectorAll('.mt-gated__stage img')].map((i) => i.getAttribute('src'))).toEqual(['/images/gated-peek.webp']);
    expect(container.querySelector('.mt-gated__joke')).toHaveAttribute('alt', '');
  });
});
