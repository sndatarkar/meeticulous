import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('../../services/api', () => ({ getBlogs: vi.fn() }));
vi.mock('../../components/common/Seo', () => ({
  default: ({ canonical }) => <i data-testid="canonical">{canonical}</i>,
}));

import { getBlogs } from '../../services/api';
import Blog from '../Blog';
import { BLOG_POSTS } from '../../data/blogPosts';
import { BLOG_TOPICS, topicOf, START_HERE, HELPFUL, SEARCH_HINT, BY_PROFESSION, PRODUCT_STEPS } from '../../data/blogIndex';

const post = (slug, extra = {}) => ({
  slug, title: `Title of ${slug}`, excerpt: 'Excerpt.', date: 'Dec 10, 2026', readMins: 5, image: null, ...extra,
});
const POSTS = [
  post('how-to-get-clients-as-a-consultant'),
  ...START_HERE.map((s) => post(s)),
  ...BY_PROFESSION.cards.map((c) => post(c.slug)),
  ...PRODUCT_STEPS.map((s) => post(s.slug)),
];

const Where = () => <i data-testid="where">{useLocation().search}</i>;
const renderAt = async (path = '/blog') => {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/blog" element={<><Blog /><Where /></>} /></Routes>
    </MemoryRouter>
  );
  await waitFor(() => expect(getBlogs).toHaveBeenCalled());
  return view;
};
const section = async (name) => (await screen.findByRole('heading', { name })).closest('section');
const postLinks = (el) => [...el.querySelectorAll('a[href^="/blog/"]')].map((a) => a.getAttribute('href').slice(6));

beforeEach(() => {
  window.history.replaceState(null, '', '/blog');
  getBlogs.mockReset();
  getBlogs.mockResolvedValue({ data: { posts: POSTS } });
});

describe('Blog list', () => {
  it('links every post in the newest-first list, folded rows included', async () => {
    await renderAt();
    const list = await section('Newest first');
    expect(postLinks(list)).toEqual(POSTS.map((p) => p.slug));
    expect(list.querySelectorAll('li:not([hidden])')).toHaveLength(7);
    fireEvent.click(within(list).getByRole('button', { name: `Show all ${POSTS.length} guides` }));
    expect(list.querySelectorAll('li:not([hidden])')).toHaveLength(POSTS.length);
  });

  it('shows the professions and the product steps in order', async () => {
    await renderAt();
    expect(postLinks(await section('Guides for your work')).slice(0, 6)).toEqual(BY_PROFESSION.cards.map((c) => c.slug));
    expect(postLinks(await section(/Sell what you know/))).toEqual(PRODUCT_STEPS.map((s) => s.slug));
  });

  it('leaves out sections whose posts the API does not return', async () => {
    getBlogs.mockResolvedValue({ data: { posts: [post('something-new')] } });
    await renderAt();
    await screen.findByRole('heading', { name: 'Newest first' });
    ['Start here', 'Guides for your work', /Sell what you know/].forEach((name) =>
      expect(screen.queryByRole('heading', { name })).toBeNull());
  });

  it('filters by topic, keeps it in the URL and stays canonical to /blog', async () => {
    await renderAt();
    fireEvent.click(await screen.findByRole('button', { name: 'Reviews 3' }));
    expect((await screen.findByRole('status')).textContent).toContain('3 guides · Reviews');
    expect((screen.getByTestId('where')).textContent).toContain('?topic=reviews');
    expect((screen.getByTestId('canonical')).textContent).toMatch(/\/blog$/);
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }));
    expect(await screen.findByRole('heading', { name: 'Newest first' })).toBeInTheDocument();
  });

  it('opens on a shared topic link and ignores an unknown one or an old ?page', async () => {
    const { unmount } = await renderAt('/blog?topic=products');
    expect((await screen.findByRole('status')).textContent).toContain('6 guides · Sell products');
    unmount();
    await renderAt('/blog?topic=nope&page=2');
    expect(await screen.findByRole('heading', { name: 'Newest first' })).toBeInTheDocument();
  });

  it('searches titles and summaries, and says so when nothing matches', async () => {
    getBlogs.mockResolvedValue({ data: { posts: [post('a', { excerpt: 'All about GST.' }), post('b')] } });
    await renderAt();
    await screen.findByRole('heading', { name: 'Newest first' });
    const box = screen.getByRole('searchbox', { name: 'Search the guides' });
    fireEvent.change(box, { target: { value: 'gst' } });
    expect((screen.getByRole('status')).textContent).toContain('1 guide for “gst”');
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText(/No guide on that yet/)).toBeInTheDocument();
  });

  it('offers good first reads when nothing is close, and the closest guides when something is', async () => {
    getBlogs.mockResolvedValue({ data: { posts: [...HELPFUL.map((s) => post(s)), post('y', { title: 'Yoga classes' })] } });
    await renderAt('/blog?q=zzz');
    expect((await screen.findByRole('status')).textContent).toContain('0 guides for “zzz”');
    expect(postLinks(screen.getByRole('status').closest('section'))).toEqual(HELPFUL);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'yoga zzz' } });
    expect(screen.getByText(/No exact match/)).toBeInTheDocument();
    expect(postLinks(screen.getByRole('status').closest('section'))).toEqual(['y']);
  });

  it('looks in every topic when the picked one has no match', async () => {
    getBlogs.mockResolvedValue({ data: { posts: [post(START_HERE[1]), post('how-to-start-online-yoga-classes', { title: 'Yoga classes' })] } });
    await renderAt('/blog?topic=reviews&q=yoga');
    expect((await screen.findByRole('status')).textContent).toContain('0 guides');
    expect(postLinks(screen.getByRole('status').closest('section'))).toEqual(['how-to-start-online-yoga-classes']);
  });

  it('brings up the calculator that fits the search, once', async () => {
    await renderAt('/blog?q=no-shows');
    const tools = await screen.findByRole('list', { name: 'Matching tools' });
    expect(within(tools).getByRole('link')).toHaveAttribute('href', '/tools/no-show-cost-calculator');
    expect(screen.getAllByRole('link', { name: /No-show cost calculator/ })).toHaveLength(1);
  });

  it('keeps the search in the address, without a router page view per letter, and reopens it', async () => {
    const { unmount } = await renderAt();
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'title' } });
    expect(window.location.search).toBe('?q=title');
    expect(screen.getByTestId('where').textContent).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Reviews 3' }));
    expect(screen.getByTestId('where').textContent).toBe('?topic=reviews&q=title');
    unmount();
    await renderAt('/blog?q=title');
    expect(screen.getByRole('searchbox').value).toBe('title');
  });

  it('uses the post art, or the official illustration without one', async () => {
    const image = 'https://x/blog/a-1b2c3d4e-1600.webp';
    getBlogs.mockResolvedValue({ data: { posts: [post('a', { image }), post(START_HERE[0])] } });
    await renderAt();
    const lead = (await screen.findByRole('heading', { name: 'Title of a' })).closest('a').querySelector('img');
    expect(lead).toHaveAttribute('loading', 'eager');
    expect(lead.getAttribute('srcset')).toContain('-480.webp 480w');
    const row = (await screen.findByRole('heading', { name: 'Start here' })).parentElement.querySelector('img');
    expect(row.getAttribute('src')).toMatch(/^\/brand\/ds\/04-illustrations\/mt-illo-[a-z]+-light\.svg$/);
  });

  it('says the guides did not load when the API fails', async () => {
    getBlogs.mockRejectedValue(new Error('down'));
    await renderAt();
    expect(await screen.findByText(/did not load/)).toBeInTheDocument();
  });
});

describe('blogIndex', () => {
  it('only names real posts, each once per section', () => {
    const real = new Set(BLOG_POSTS.map((p) => p.slug));
    const lists = [START_HERE, HELPFUL, [...BY_PROFESSION.cards, ...BY_PROFESSION.links].map((i) => i.slug), PRODUCT_STEPS.map((i) => i.slug)];
    lists.forEach((l) => {
      expect(l.filter((s) => !real.has(s))).toEqual([]);
      expect(new Set(l).size).toBe(l.length);
    });
  });

  it('files every post under a listed topic', () => {
    const keys = new Set(BLOG_TOPICS.map((t) => t.key));
    expect(BLOG_POSTS.filter((p) => !keys.has(topicOf(p.slug).key))).toEqual([]);
  });
});
