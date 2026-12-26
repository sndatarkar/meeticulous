import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const api = vi.hoisted(() => ({
  getBlogBySlug: vi.fn(), getBlogComments: vi.fn(), postBlogComment: vi.fn(), setBlogReaction: vi.fn(),
}));
const auth = vi.hoisted(() => ({ value: {} }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth.value }));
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
configure({ asyncUtilTimeout: 3000 }); // the green boxes hold the page for a moment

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
  auth.value = { user: null, mode: 'traveling' };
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

  it('shows the section being read in full and every other row on one line', async () => {
    // jsdom puts every heading at top 0 (above the reading line), so which row is "being read"
    // raced the headings' first paint. Put them below the line: the first row is the one read.
    const box = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 2000, bottom: 2040, left: 0, right: 0, width: 0, height: 40, x: 0, y: 2000 });
    await open();
    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole('link');
    const cut = links.map((a) => a.querySelector('.bp-toc__text').classList.contains('is-cut'));
    expect(cut).toEqual([false, true, true]);
    expect(links[0]).not.toHaveAttribute('title');
    expect(links[1]).toHaveAttribute('title', 'Pick a niche');
    box.mockRestore();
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
    fireEvent.change(screen.getByRole('textbox', { name: /your booking link/i }), { target: { value: 'Asha Rao!' } });
    expect(screen.getByText('meeticulous.com/asharao')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /claim your free link/i }));
    expect(peekHeroSlug()).toBe('asharao');
    expect(screen.getByTestId('where').textContent).toBe('/become-a-host');
  });
});

describe('in-article ad (phones and tablets)', () => {
  const ad = () => screen.getByRole('link', { name: /get your booking link/i });
  const H = (n) => Array.from({ length: n }, (_, i) => [{ h2: `Heading ${i + 1}` }, { p: `Text ${i + 1}.` }]).flat();

  it('is one tappable link, right before the 4th heading', async () => {
    await open({ body: [{ p: 'Intro.' }, ...H(6)] });
    expect(ad()).toHaveAttribute('href', '/become-a-host');
    expect(ad().querySelector('input,button,a')).toBeNull();
    expect(ad().nextElementSibling).toBe(screen.getByRole('heading', { name: 'Heading 4' }));
  });

  it('closes the article when there are fewer than four headings', async () => {
    await open({ body: [{ p: 'Intro.' }, ...H(2)] });
    expect(ad().previousElementSibling.textContent).toBe('Text 2.');
    expect(ad().nextElementSibling).toBeNull();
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
    fireEvent.click(await screen.findByRole('button', { name: /^Loved it/ }));
    expect(api.setBlogReaction).toHaveBeenLastCalledWith('how-to-get-clients', { reaction: 'heart', visitor_id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    await act(async () => {});
    unmount();
    await open();
    const heart = await screen.findByRole('button', { name: /^Loved it/ });
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    api.setBlogReaction.mockRejectedValueOnce(new Error('down'));
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute('aria-pressed', 'true'));
    expect(api.setBlogReaction).toHaveBeenLastCalledWith('how-to-get-clients', expect.objectContaining({ reaction: null }));
  });

  it('shows how many readers picked each reaction and moves the count with the click', async () => {
    api.getBlogComments.mockResolvedValue({ data: { open: true, comments: [], reactions: { heart: 12, idea: 1 } } });
    await open();
    const button = (name) => screen.findByRole('button', { name });
    fireEvent.click(await button('Loved it, 12'));
    expect(await button('Loved it, 13')).toHaveAttribute('aria-pressed', 'true');
    await act(async () => {});
    fireEvent.click(await button('Gave me an idea, 1'));
    expect(await button('Gave me an idea, 2')).toHaveAttribute('aria-pressed', 'true');
    await button('Loved it, 12');
    await button('Missed the mark'); // nobody yet: no number
  });

  it('a click during a save is kept and sent next', async () => {
    let done;
    api.setBlogReaction.mockReturnValueOnce(new Promise((r) => { done = r; }));
    await open();
    fireEvent.click(await screen.findByRole('button', { name: /^Loved it/ }));
    fireEvent.click(screen.getByRole('button', { name: /^On fire/ }));
    expect(api.setBlogReaction).toHaveBeenCalledTimes(1);
    await act(async () => { done({ data: {} }); });
    expect(api.setBlogReaction).toHaveBeenCalledTimes(2);
    expect(api.setBlogReaction).toHaveBeenLastCalledWith('how-to-get-clients', expect.objectContaining({ reaction: 'fire' }));
    expect(screen.getByRole('button', { name: /^On fire/ })).toHaveAttribute('aria-pressed', 'true');
  });

  const write = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const LIVE = { id: '9', name: 'Asha', role: null, handle: null, author_kind: 'visitor', body: 'Very useful', created_at: '2026-12-15T00:00:00Z' };

  it('a visitor gets a code by email, then the comment shows at once', async () => {
    api.getBlogComments.mockResolvedValue({ data: { open: true, comments: [{ ...LIVE, id: '1', name: 'Ravi', handle: 'ravi', body: 'Nice <b>post</b>' }] } });
    api.postBlogComment.mockResolvedValueOnce({ data: { otp_sent: true } })
      .mockResolvedValueOnce({ data: { held: false, message: 'Your comment is live.', comment: LIVE } });
    await open();
    expect(await screen.findByText('Nice <b>post</b>')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'meeticulous.com/ravi' })).toHaveAttribute('href', '/ravi');

    expect(screen.getByRole('checkbox', { name: /get updates/i }).checked).toBe(false); // consent is never pre-ticked
    write('Name', 'Asha'); write('Email', 'asha@mail.test'); write('Comment', 'Very useful');
    fireEvent.click(screen.getByRole('checkbox', { name: /get updates/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    const code = await screen.findByLabelText('6-digit code');
    expect(screen.getByText('asha@mail.test')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish comment' }).disabled).toBe(true);
    fireEvent.change(code, { target: { value: '12 34-56' } }); // the sixth digit publishes, no button
    await waitFor(() => expect(document.querySelector('.otp-slots').className).toContain('is-good'));
    expect(await screen.findByText('Very useful')).toBeInTheDocument();
    expect(api.postBlogComment).toHaveBeenLastCalledWith('how-to-get-clients',
      expect.objectContaining({ name: 'Asha', email: 'asha@mail.test', body: 'Very useful', subscribe: true, otp: '123456', website: '' }));
    expect(screen.getByLabelText('Comment').value).toBe('');
  });

  it('a wrong code keeps the comment so the reader can try again', async () => {
    api.postBlogComment.mockResolvedValueOnce({ data: { otp_sent: true } }).mockRejectedValueOnce({ response: { status: 400, data: { message: 'Incorrect code', field: 'otp' } } });
    await open();
    await screen.findByText('Leave a comment');
    write('Name', 'Asha'); write('Email', 'asha@mail.test'); write('Comment', 'Very useful');
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '111111' } });
    await waitFor(() => expect(document.querySelector('.otp-slots').className).toContain('is-bad'));
    expect(screen.getByRole('alert').textContent).toBe('Incorrect code'); // under the boxes
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish comment' }).disabled).toBe(false));
    expect(api.postBlogComment).toHaveBeenCalledTimes(2); // the code request and one try: no loop
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Comment').value).toBe('Very useful');
  });

  it('signed in: no email or code, and it posts as the space you are in', async () => {
    auth.value = { user: { id: 'h1', name: 'Asha Rao', is_host: true }, mode: 'hosting' };
    api.postBlogComment.mockResolvedValue({ data: { held: false, message: 'Your comment is live.', comment: { ...LIVE, name: 'Asha Rao' } } });
    await open();
    expect((await screen.findByText(/Commenting as/)).textContent).toBe('Commenting as Asha Rao · Host');
    expect(screen.queryByLabelText('Email')).toBeNull();
    write('Comment', 'Very useful');
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('Very useful')).toBeInTheDocument();
    expect(api.postBlogComment).toHaveBeenCalledWith('how-to-get-clients', expect.objectContaining({ as: 'host' }));
  });
});

describe('wide tables', () => {
  it('get a slider only when they do not fit, and it moves the table', async () => {
    const { unmount } = await open();
    expect(screen.queryByRole('slider', { name: /scroll table/i })).toBeNull();
    unmount();
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(700);
    const view = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    await open();
    const slider = screen.getByRole('slider', { name: /scroll table/i });
    expect(slider.max).toBe('400');
    fireEvent.change(slider, { target: { value: '250' } });
    expect(screen.getByRole('region', { name: 'City, Fee' }).scrollLeft).toBe(250);
    wide.mockRestore(); view.mockRestore();
  });
});
