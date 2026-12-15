import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const api = vi.hoisted(() => ({
  getBlogBySlug: vi.fn(), getBlogComments: vi.fn(), postBlogComment: vi.fn(), setBlogReaction: vi.fn(),
}));
vi.mock('../../../services/api', async (orig) => ({ ...(await orig()), ...api }));

import BlogPost from '../../../pages/BlogPost';
import { headingsOf } from '../blogHeadings';
import { peekHeroSlug } from '../../../utils/heroSlug';

const POST = {
  slug: 'how-to-get-clients', title: 'How to get clients', excerpt: 'A deck.', category: 'Growth', author: 'Shubham Datarkar',
  date: 'Dec 10, 2026', published_at: '2026-12-10T00:00:00Z', updated_at: '2026-12-10T00:00:00Z', readMins: 8, image: null, summary: [],
  body: [
    { p: 'First paragraph with [a link](/pricing).' },
    { h2: '1. Pick a niche' }, { p: 'Second paragraph.' },
    { h2: 'Pick a niche' }, { table: { head: ['City', 'Fee'], rows: [['Pune', '500'], ['Delhi', '900'], ['Goa', '700'], ['Surat', '300']] } },
    { quote: 'Sell the outcome.', cite: 'Asha' },
    { faq: [{ q: 'Is it free?', a: 'Yes.' }] },
  ],
};
const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const open = async (post = {}) => {
  api.getBlogBySlug.mockResolvedValue({ data: { post: { ...POST, ...post } } });
  const view = render(
    <MemoryRouter initialEntries={['/blog/how-to-get-clients']}>
      <Where />
      <Routes><Route path="/blog/:slug" element={<BlogPost />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { level: 1 });
  return view;
};

const RealIO = window.IntersectionObserver;
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  Object.values(api).forEach((f) => f.mockReset());
  api.getBlogComments.mockResolvedValue({ data: { open: true, comments: [] } });
  api.setBlogReaction.mockResolvedValue({ data: {} });
  window.scrollTo = vi.fn();
  // Everything is "near the viewport" at once.
  window.IntersectionObserver = global.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; }
    observe() { this.cb([{ isIntersecting: true }]); }
    disconnect() {} unobserve() {}
  };
  window.matchMedia = (q) => ({ matches: /hover: hover/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
});
afterEach(() => { window.IntersectionObserver = global.IntersectionObserver = RealIO; });

describe('contents list', () => {
  it('gives every heading a unique id and drops numbers the list already shows', () => {
    expect(headingsOf(POST.body)).toEqual([
      { index: 1, id: '1-pick-a-niche', label: 'Pick a niche' },
      { index: 3, id: 'pick-a-niche', label: 'Pick a niche' },
      { index: 6, id: 'common-questions', label: 'Common questions' },
    ]);
    expect(headingsOf([{ h2: 'Same' }, { h2: 'Same' }, { h2: 'हिंदी' }]).map((h) => h.id)).toEqual(['same', 'same-2', 'section-3']);
    expect(headingsOf([{ h2: 'Frequently asked questions' }, { faq: [] }]).map((h) => h.label)).toEqual(['Frequently asked questions']);
    expect(headingsOf(null)).toEqual([]);
  });

  it('links to headings that exist on the page', async () => {
    const { container } = await open();
    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole('link');
    expect(links).toHaveLength(3);
    links.forEach((a) => expect(container.querySelector(a.getAttribute('href').replace('#1', '#\\31 '))).not.toBeNull());
  });
});

describe('article', () => {
  it('shows the author card after the first paragraph on founder posts only', async () => {
    const { container, unmount } = await open();
    const card = screen.getByRole('region', { name: 'About the author' });
    const first = screen.getByText(/First paragraph/);
    expect(first.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.compareDocumentPosition(container.querySelector('#pick-a-niche')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    await open({ author: 'Meeticulous' });
    expect(screen.queryByRole('region', { name: 'About the author' })).toBeNull();
  });

  it('shows Key takeaways only when a summary was written', async () => {
    const { unmount } = await open();
    expect(screen.queryByText('Key takeaways')).toBeNull();
    unmount();
    await open({ summary: ['Pick one niche.', 'Charge upfront.'] });
    expect(screen.getByText('Pick one niche.')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: /read more/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /show less/i })).toHaveAttribute('aria-expanded', 'true');
  });

  it('filters a longer table', async () => {
    await open();
    fireEvent.change(screen.getByRole('searchbox', { name: /filter table/i }), { target: { value: 'goa' } });
    expect(screen.getByText('Goa')).toBeInTheDocument();
    expect(screen.queryByText('Pune')).toBeNull();
  });
});

describe('link preview', () => {
  it('a mouse click previews the link; opening it from there navigates', async () => {
    await open();
    fireEvent.click(screen.getByRole('link', { name: 'a link' }), { detail: 1 });
    expect(screen.getByTestId('where').textContent).toBe('/blog/how-to-get-clients');
    const preview = screen.getByRole('dialog', { name: 'Link preview' });
    expect(preview.textContent).toContain('meeticulous.com/pricing');
    fireEvent.click(within(preview).getByRole('link', { name: /open/i }));
    expect(screen.getByTestId('where').textContent).toBe('/pricing');
  });

  it('keyboard activation goes straight to the page', async () => {
    await open();
    fireEvent.click(screen.getByRole('link', { name: 'a link' }), { detail: 0 });
    expect(screen.getByTestId('where').textContent).toBe('/pricing');
  });

  it('closes on Escape', async () => {
    await open();
    fireEvent.click(screen.getByRole('link', { name: 'a link' }), { detail: 1 });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Link preview' })).toBeNull();
  });
});

describe('sidebar ad', () => {
  it('carries the typed handle to sign-up', async () => {
    await open();
    fireEvent.change(screen.getByLabelText(/your booking link/i), { target: { value: 'Asha Rao!' } });
    expect(screen.getByText('meeticulous.com/asharao')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /claim your free link/i }));
    expect(peekHeroSlug()).toBe('asharao');
    expect(screen.getByTestId('where').textContent).toBe('/become-a-host');
  });
});

describe('reactions and comments', () => {
  it('stay hidden until the server says they are open', async () => {
    api.getBlogComments.mockResolvedValue({ data: { open: false, comments: [] } });
    await open();
    await waitFor(() => expect(api.getBlogComments).toHaveBeenCalled());
    expect(screen.queryByText('How was this article?')).toBeNull();
    expect(screen.queryByText('Leave a comment')).toBeNull();
  });

  it('a reaction toggles, is remembered, and is undone if saving fails', async () => {
    const { unmount } = await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Loved it' }));
    expect(api.setBlogReaction).toHaveBeenLastCalledWith('how-to-get-clients', { reaction: 'heart', visitor_id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    await act(async () => {});
    unmount();
    await open();
    const heart = await screen.findByRole('button', { name: 'Loved it' });
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    api.setBlogReaction.mockRejectedValueOnce(new Error('down'));
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'));
    expect(api.setBlogReaction).toHaveBeenLastCalledWith('how-to-get-clients', expect.objectContaining({ reaction: null }));
  });

  it('sends a comment, explains the wait, and lists approved ones with their handle', async () => {
    api.getBlogComments.mockResolvedValue({ data: { open: true, comments: [{ id: '1', name: 'Ravi', role: 'Coach', handle: 'ravi', body: 'Nice <b>post</b>', created_at: '2026-12-14T00:00:00Z' }] } });
    api.postBlogComment.mockResolvedValue({ data: { message: 'Thanks! Your comment will appear once we have checked it.' } });
    await open();
    expect(await screen.findByText('Nice <b>post</b>')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'meeticulous.com/ravi' })).toHaveAttribute('href', '/ravi');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha' } });
    fireEvent.change(screen.getByLabelText('Comment'), { target: { value: 'Very useful' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText(/once we have checked it/)).toBeInTheDocument();
    expect(api.postBlogComment).toHaveBeenCalledWith('how-to-get-clients', expect.objectContaining({ name: 'Asha', body: 'Very useful', website: '' }));
  });
});
