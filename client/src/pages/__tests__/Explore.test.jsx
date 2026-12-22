import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Explore from '../Explore';
import ExploreResults from '../ExploreResults';
import { ExploreCardCarousel } from '../../components/guest/ExploreRecommendations';
import { getExploreServices, getGuestBookings } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { takeAnswer } from '../../utils/exploreAnswer';

vi.mock('../../services/api', () => ({
  getExploreServices: vi.fn(), getGuestBookings: vi.fn(), logExploreClick: vi.fn(),
  getExploreSuggestions: vi.fn().mockResolvedValue({ data: { suggestions: [] } }),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
const seo = vi.fn();
vi.mock('../../components/common/Seo', () => ({ default: props => { seo(props); return null; } }));

const Where = () => {
  const location = useLocation();
  const navigate = useNavigate();
  return <><span data-testid="where">{location.pathname + location.search}</span><button onClick={() => navigate(-1)}>Back</button></>;
};
const open = path => render(
  <MemoryRouter initialEntries={['/pricing', path]} initialIndex={1}>
    <Where />
    <Routes>
      <Route path="/pricing" element={<p>Pricing page</p>} />
      <Route path="/explore" element={<Explore />} />
      <Route path="/explore/:type" element={<p>Results page</p>} />
    </Routes>
  </MemoryRouter>,
);
const where = () => screen.getByTestId('where').textContent;
const cards = (count, name = 'Pick') => Array.from({ length: count }, (_, i) => ({ id: `${name}-${i}`, title: `${name} ${i}`, price: 500 }));
const reply = services => ({ data: { services, meta: { total: services.length, totalPages: 1, page: 1 } } });

// The rows of the other pages ask too: only the first request for the picks gets `respond`.
const firstPicks = respond => {
  let used = false;
  getExploreServices.mockImplementation(({ type }) => {
    if (type) return Promise.resolve({ data: { type, items: [], meta: {} } });
    if (used) return Promise.resolve(reply(cards(8)));
    used = true;
    return respond();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useAuth.mockReturnValue({});
  getExploreServices.mockResolvedValue(reply(cards(8)));
});

describe('<Explore> start page', () => {
  it('searching opens the results page, and Back returns here', async () => {
    getExploreServices.mockImplementation(({ type }) => Promise.resolve({ data: { ...reply(cards(8)).data, type: type === 'auto' ? 'services' : type } }));
    open('/explore?utm_source=ig');
    const box = screen.getByRole('combobox', { name: 'What do you need?' });
    fireEvent.change(box, { target: { value: 'yoga in Nagpur' } });
    fireEvent.submit(box.closest('form'));
    await vi.waitFor(() => expect(where()).toBe('/explore/services?q=yoga+in+Nagpur&utm_source=ig'));
    fireEvent.click(screen.getByText('Back'));
    expect(where()).toBe('/explore?utm_source=ig');
    expect(await screen.findByRole('heading', { name: 'Top services' })).toBeTruthy();
  });

  it.each([
    ['/explore?category=advocate&service=legal', '/explore/services?category=advocate&service=legal'],
    ['/explore?page=2', '/explore/services?page=2'],
  ])('old link %s opens %s without choosing, and Back leaves Explore', (from, to) => {
    open(from);
    expect(getExploreServices).not.toHaveBeenCalled();
    expect(where()).toBe(to);
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Pricing page')).toBeTruthy();
  });

  it('shows eight popular picks, then rows from the last search and last booking', async () => {
    useAuth.mockReturnValue({ user: { id: 'guest-1' } });
    sessionStorage.setItem('meeticulous:explore-search:guest-1', JSON.stringify({ q: 'design' }));
    getGuestBookings.mockResolvedValue({ data: [
      { service_id: 'past', status: 'completed', created_at: '2026-12-01', services: { title: 'Yoga' } },
      { service_id: 'recent', status: 'confirmed', created_at: '2026-12-02', services: { title: 'Career coaching' } },
      { service_id: 'cancelled', status: 'cancelled', created_at: '2026-12-03', services: { title: 'Legal guidance' } },
    ] });
    getExploreServices.mockImplementation(({ q, page }) => Promise.resolve(reply(
      q === 'design' ? [{ id: 'design', title: 'Portfolio review' }]
        : q === 'Career coaching' ? [{ id: 'recent', title: 'Career coaching' }, { id: 'related', title: 'Interview practice' }]
          : page === 2 ? [{ id: 'discover', title: 'Photography' }]
            : cards(8),
    )));
    open('/explore');
    const searchRow = await screen.findByRole('region', { name: 'Based on your last search' });
    const bookingRow = await screen.findByRole('region', { name: 'Based on your last booked service' });
    expect(within(searchRow).getByText('Portfolio review')).toBeTruthy();
    expect(within(bookingRow).getByText('Interview practice')).toBeTruthy();
    expect(within(bookingRow).queryByText('Career coaching')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 3 })[7].textContent).toBe('Pick 7');
    expect(within(await screen.findByRole('region', { name: 'More to explore' })).getByText('Photography')).toBeTruthy();
    expect(screen.queryByText('Trending services')).toBeNull();
    for (const [params] of getExploreServices.mock.calls) expect(params.log).toBe(0);
  });

  it('offers a retry when the picks fail, and search still works', async () => {
    firstPicks(() => Promise.reject(new Error('offline')));
    open('/explore');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Pick 0')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'What do you need?' })).toBeTruthy();
  });

  it('offers the same retry when the API is rate-limited, and stays indexable', async () => {
    firstPicks(() => Promise.resolve({ data: { services: [], meta: { rateLimited: true } } }));
    open('/explore');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(seo.mock.calls.at(-1)[0].robots).toBeUndefined();
  });

  it('the headline moves on by itself, and reads as one steady sentence', () => {
    vi.useFakeTimers();
    try {
      open('/explore');
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading.querySelector('.sr-only').textContent).toMatch(/^Find someone or something Meeticulous: book 1:1 services/);
      const shown = heading.querySelector('[aria-hidden]');
      expect(shown.textContent).toContain('to fix your SEO');
      act(() => vi.advanceTimersByTime(5000));
      expect(shown.textContent).toContain('to learn system design');
      screen.getByRole('combobox', { name: 'What do you need?' }).focus(); // the guest is searching: it waits
      act(() => vi.advanceTimersByTime(15000));
      expect(shown.textContent).toContain('to learn system design');
      expect(shown.textContent).not.toContain('to prep your interview');
    } finally { vi.useRealTimers(); }
  });

  it('the headline follows the words being typed, and keeps its own for words it has no drawing for', () => {
    open('/explore');
    const shown = screen.getByRole('heading', { level: 1 }).querySelector('[aria-hidden]');
    const written = () => [...shown.querySelectorAll('.xh-words > span:last-child')].map(word => word.textContent);
    const box = screen.getByRole('combobox', { name: 'What do you need?' });
    expect(written()).toEqual(['one', 'to fix your SEO']);
    fireEvent.change(box, { target: { value: 'cv review' } });
    expect(written()).toEqual(['thing', 'to polish your resume']);
    fireEvent.change(box, { target: { value: 'pottery' } });
    expect(written()).toEqual(['one', 'to fix your SEO']);
    fireEvent.change(box, { target: { value: '' } });
    expect(written()).toEqual(['one', 'to fix your SEO']);
  });

  it('Surprise Me: the same search without picks, or Moments when the box is empty', () => {
    const { unmount } = open('/explore?utm_source=ig');
    getExploreServices.mockReturnValue(new Promise(() => {}));
    fireEvent.change(screen.getByRole('combobox', { name: 'What do you need?' }), { target: { value: 'seo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Surprise Me' }));
    expect(where()).toBe('/explore?q=seo&plain=1&utm_source=ig');
    expect(getExploreServices).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'auto', q: 'seo', plain: '1' }), expect.anything());
    unmount();
    open('/explore');
    fireEvent.click(screen.getByRole('button', { name: 'Search It' })); // nothing to search for
    expect(where()).toBe('/explore');
    fireEvent.click(screen.getByRole('button', { name: 'Surprise Me' }));
    expect(where()).toBe('/moments');
  });

  it('the empty box offers ideas, and one tap searches for it', () => {
    open('/explore');
    getExploreServices.mockReturnValue(new Promise(() => {}));
    fireEvent.focus(screen.getByRole('combobox', { name: 'What do you need?' }));
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['SEO consultation', 'Mock interview', 'System design', 'Resume template']);
    fireEvent.click(screen.getByRole('option', { name: 'Mock interview' }));
    expect(where()).toBe('/explore?q=Mock+interview');
  });

  it('links to all services and to hosting', async () => {
    open('/explore');
    await screen.findByText('Pick 0');
    expect(screen.getByRole('link', { name: 'See all services' })).toHaveAttribute('href', '/explore/services');
    expect(screen.getByRole('link', { name: /Become a host/ })).toHaveAttribute('href', '/become-a-host');
  });

  it('is indexable unless there is nothing to book', async () => {
    const { unmount } = open('/explore');
    await screen.findByText('Pick 0');
    expect(seo.mock.calls.at(-1)[0].robots).toBeUndefined();
    unmount();
    getExploreServices.mockResolvedValue(reply([]));
    open('/explore');
    await vi.waitFor(() => expect(seo.mock.calls.at(-1)[0].robots).toBe('noindex, follow'));
  });
});

describe('from the start page to the chosen page, together', () => {
  it('shows the results from the one request that chose the page', async () => {
    getExploreServices.mockImplementation(({ type }) => Promise.resolve({ data: type === 'auto'
      ? { type: 'courses', items: [{ id: 'c', title: 'React from scratch', url: '/asha/courses/react' }], meta: { total: 1, totalPages: 1, match: 'exact', counts: {} },
        filters: { parsed: { text: 'react course', location: 'Nagpur', mode: '', rest: 'react course' }, applied: { city: 'Nagpur', mode: '' } } }
      : { type: type || 'services', items: [], services: cards(8), meta: {} } }));
    render(
      <MemoryRouter initialEntries={['/explore']}>
        <Where />
        <Routes><Route path="/explore" element={<Explore />} /><Route path="/explore/courses" element={<ExploreResults type="courses" />} /></Routes>
      </MemoryRouter>,
    );
    const box = screen.getByRole('combobox', { name: 'What do you need?' });
    fireEvent.change(box, { target: { value: 'react course in Nagpur' } });
    fireEvent.submit(box.closest('form'));
    expect(await screen.findByText('React from scratch')).toBeTruthy();
    expect(where()).toBe('/explore/courses?q=react+course&city=Nagpur');
    expect(getExploreServices.mock.calls.filter(([params]) => params.log !== 0)).toHaveLength(1);
    fireEvent.click(screen.getByText('Back'));
    expect(where()).toBe('/explore');
  });
});

describe('a search with no page yet', () => {
  const answer = (type, items = cards(1)) => ({ data: { type, items, meta: { total: 1, totalPages: 1 } } });

  it('opens the page the API chose and hands its answer over', async () => {
    const data = answer('courses');
    getExploreServices.mockResolvedValue(data);
    open('/explore?q=react+course&utm_source=ig');
    await vi.waitFor(() => expect(where()).toBe('/explore/courses?q=react+course&utm_source=ig'));
    expect(getExploreServices).toHaveBeenCalledTimes(1);
    expect(getExploreServices.mock.calls[0][0]).toMatchObject({ type: 'auto', q: 'react course' });
    expect(takeAnswer('/explore/courses?q=react+course&utm_source=ig')).toBe(data.data);
    expect(takeAnswer('/explore/courses?q=react+course&utm_source=ig')).toBeNull(); // used once
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Pricing page')).toBeTruthy();
  });

  it.each([
    ['fails', () => Promise.reject(new Error('offline'))],
    ['is rate-limited', () => Promise.resolve({ data: { type: 'services', items: [], meta: { rateLimited: true } } })],
    ['names a page this version does not have', () => Promise.resolve(answer('memberships'))],
  ])('if choosing %s, Services opens with the same words', async (_name, respond) => {
    getExploreServices.mockImplementation(respond);
    open('/explore?q=yoga');
    await vi.waitFor(() => expect(where()).toBe('/explore/services?q=yoga'));
    expect(takeAnswer('/explore/services?q=yoga')).toBeNull();
  });

  it('stays out of Google while it chooses', () => {
    getExploreServices.mockReturnValue(new Promise(() => {}));
    open('/explore?q=yoga');
    expect(seo.mock.calls.at(-1)[0].robots).toBe('noindex, follow');
    expect(screen.getByRole('combobox', { name: 'What do you need?' }).value).toBe('yoga');
  });
});

describe('the other pages, from the start page', () => {
  const byType = params => Promise.resolve(params.type && params.type !== 'services'
    ? { data: { type: params.type, items: [{ id: params.type, title: `A ${params.type} item`, hostName: 'Asha Rao', hostUsername: 'asha', serviceCount: 1, url: '/asha' }], meta: {} } }
    : reply(cards(8)));

  it('has a row of four for each', async () => {
    getExploreServices.mockImplementation(byType);
    open('/explore');
    for (const [name, href] of [['Hosts to meet', 'hosts'], ['Courses to start with', 'courses'], ['Ready to download', 'products']]) {
      const row = await screen.findByRole('region', { name });
      expect(within(row).getByRole('link', { name: `See all ${href}` })).toHaveAttribute('href', `/explore/${href}`);
    }
    expect(getExploreServices).toHaveBeenCalledWith({ type: 'courses', limit: 4, log: 0 }, expect.anything());
  });

  it('on a phone each row swipes, like the picks', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    getExploreServices.mockImplementation(byType);
    open('/explore');
    for (const name of ['Hosts to meet', 'Courses to start with', 'Ready to download']) {
      expect(await screen.findByRole('region', { name: `${name}, swipe to browse` })).toBeTruthy();
    }
    expect(screen.getByText(/Visit/)).toBeTruthy(); // still a host card
    vi.unstubAllGlobals();
  });

  it('a row that fails or is empty is left out; the rest stay', async () => {
    getExploreServices.mockImplementation(params => (params.type === 'courses' ? Promise.reject(new Error('down'))
      : params.type === 'products' ? Promise.resolve({ data: { items: [], meta: {} } }) : byType(params)));
    open('/explore');
    await screen.findByRole('region', { name: 'Hosts to meet' });
    await screen.findByText('Pick 0');
    expect(screen.queryByText('Courses to start with')).toBeNull();
    expect(screen.queryByText('Ready to download')).toBeNull();
  });
});

describe('card carousel', () => {
  const items = Array.from({ length: 8 }, (_, index) => ({ id: `item-${index}`, title: `Service ${index + 1}` }));
  const setup = mobile => {
    render(<MemoryRouter><ExploreCardCarousel title="Recommended services" items={items} offset={0} mobile={mobile} /></MemoryRouter>);
    const row = screen.getByRole('region', { name: 'Recommended services' });
    return {
      titles: () => within(row).getAllByRole('heading', { level: 3 }).map(card => card.textContent),
      next: () => fireEvent.click(within(row).getByRole('button', { name: /Next cards/ })),
    };
  };

  it('advances by three cards on desktop and keeps one card in view', () => {
    const { titles, next } = setup(false);
    expect(titles()).toEqual(['Service 1', 'Service 2', 'Service 3', 'Service 4']);
    next();
    expect(titles()).toEqual(['Service 4', 'Service 5', 'Service 6', 'Service 7']);
    next();
    expect(titles()).toEqual(['Service 5', 'Service 6', 'Service 7', 'Service 8']);
  });

  it('shows one card per slide on phones', () => {
    const { titles, next } = setup(true);
    expect(titles()).toEqual(['Service 1']);
    next();
    expect(titles()).toEqual(['Service 2']);
  });
});
