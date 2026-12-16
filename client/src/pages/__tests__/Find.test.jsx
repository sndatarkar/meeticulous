import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Find from '../Find';
import { ExploreCardCarousel } from '../../components/guest/ExploreRecommendations';
import { getExploreServices, getExploreCategories, getGuestBookings } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

vi.mock('../../services/api', () => ({
  getExploreServices: vi.fn(), getExploreCategories: vi.fn(), getGuestBookings: vi.fn(), logExploreClick: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({});
  sessionStorage.clear();
  getExploreCategories.mockResolvedValue({ data: { categories: [] } });
});

it('advances the desktop carousel by three cards and keeps one card in view', () => {
  const items = Array.from({ length: 8 }, (_, index) => ({
    id: `item-${index}`, title: `Service ${index + 1}`,
  }));
  render(<MemoryRouter><ExploreCardCarousel title="Recommended services" items={items} offset={0} /></MemoryRouter>);
  const row = screen.getByRole('region', { name: 'Recommended services' });
  const titles = () => within(row).getAllByRole('heading', { level: 3 }).map(card => card.textContent);

  expect(titles()).toEqual(['Service 1', 'Service 2', 'Service 3', 'Service 4']);
  fireEvent.click(within(row).getByRole('button', { name: /Next cards/ }));
  expect(titles()).toEqual(['Service 4', 'Service 5', 'Service 6', 'Service 7']);
  fireEvent.click(within(row).getByRole('button', { name: /Next cards/ }));
  expect(titles()).toEqual(['Service 5', 'Service 6', 'Service 7', 'Service 8']);
});

it('shows recommendations after the first eight cards using the latest search and confirmed booking', async () => {
  useAuth.mockReturnValue({ user: { id: 'guest-1' } });
  sessionStorage.setItem('meeticulous:explore-search:guest-1', JSON.stringify({ q: 'design' }));
  getGuestBookings.mockResolvedValue({ data: [
    { service_id: 'past', status: 'completed', created_at: '2026-12-01', services: { title: 'Yoga' } },
    { service_id: 'recent', status: 'confirmed', created_at: '2026-12-02', services: { title: 'Career coaching' } },
    { service_id: 'cancelled', status: 'cancelled', created_at: '2026-12-03', services: { title: 'Legal guidance' } },
  ] });
  const featured = Array.from({ length: 8 }, (_, i) => ({ id: `featured-${i}`, title: `Featured ${i}` }));
  getExploreServices.mockImplementation(({ q, page }) => Promise.resolve({ data: {
    services: q === 'design' ? [{ id: 'design', title: 'Portfolio review' }]
      : q === 'Career coaching' ? [{ id: 'recent', title: 'Career coaching' }, { id: 'related', title: 'Interview practice' }]
      : page === 2 ? [{ id: 'discover', title: 'Photography' }]
      : featured,
    meta: { total: 9, totalPages: 2, page: page || 1 },
  } }));

  render(<MemoryRouter initialEntries={['/find']}><Find /></MemoryRouter>);
  const searchRow = await screen.findByRole('region', { name: 'Based on your last search' });
  const bookingRow = await screen.findByRole('region', { name: 'Based on your last booked service' });
  expect(within(searchRow).getByText('Portfolio review')).toBeTruthy();
  expect(within(bookingRow).getByText('Interview practice')).toBeTruthy();
  expect(within(bookingRow).queryByText('Career coaching')).toBeNull();
  expect(screen.getAllByRole('heading', { level: 3 })[7].textContent).toBe('Featured 7');
});

it('shows local sample cards on an unavailable API and filters them by date', async () => {
  vi.stubEnv('MODE', 'development');
  try {
    getExploreServices.mockRejectedValue(new Error('Offline'));
    render(<MemoryRouter initialEntries={['/find']}><Find /></MemoryRouter>);
    const row = await screen.findByRole('region', { name: 'Trending services' });
    expect(within(row).getAllByRole('heading', { level: 3, hidden: true })).toHaveLength(8);
    const initialCards = within(row).getAllByRole('heading', { level: 3 }).map(card => card.textContent);
    expect(initialCards).toHaveLength(4);
    fireEvent.click(within(row).getByRole('button', { name: /Next cards/ }));
    const nextCards = within(row).getAllByRole('heading', { level: 3 }).map(card => card.textContent);
    expect(nextCards).toHaveLength(4);
    expect(nextCards.some(card => !initialCards.includes(card))).toBe(true);
    fireEvent.click(within(row).getByRole('button', { name: /Previous cards/ }));
    expect(within(row).getAllByRole('heading', { level: 3 }).map(card => card.textContent)).toEqual(initialCards);
    for (const name of ['Based on your last search', 'Based on your last booked service', 'Top-rated services', 'Free services', 'More to explore']) {
      const section = screen.getByRole('region', { name });
      expect(within(section).getAllByRole('heading', { level: 3, hidden: true })).toHaveLength(8);
      const next = within(section).getByRole('button', { name: /Next cards/ });
      expect(next.disabled).toBe(false);
      const firstSet = within(section).getAllByRole('article');
      fireEvent.click(next);
      expect(within(section).getAllByRole('article')).toHaveLength(4);
      expect(within(section).getAllByRole('article')[0]).not.toBe(firstSet[0]);
    }
    expect(screen.getAllByRole('article')).toHaveLength(32);
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).toBeNull();
    expect(screen.queryByRole('link', { name: /career coaching/i })).toBeNull();

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-14' } });
    expect(screen.queryByRole('heading', { name: 'Career coaching' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Design portfolio review' })).toBeTruthy();
  } finally {
    vi.unstubAllEnvs();
  }
});

it('shows twelve search results before linking to the next page of the same search', async () => {
  const results = Array.from({ length: 13 }, (_, index) => ({
    id: `result-${index + 1}`, title: `Coaching result ${index + 1}`,
  }));
  getExploreServices.mockImplementation(({ page, limit }) => Promise.resolve({ data: {
    services: results.slice((page - 1) * limit, page * limit),
    meta: { total: results.length, totalPages: Math.ceil(results.length / limit), page },
  } }));

  render(<MemoryRouter initialEntries={['/find?q=coaching']}><Find /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Coaching result 12' });
  expect(screen.getAllByRole('heading', { name: /^Coaching result \d+$/ })).toHaveLength(12);
  const next = screen.getByRole('link', { name: 'Next page' });
  expect(next).toHaveAttribute('href', '/find?q=coaching&page=2');
  fireEvent.click(next);
  await screen.findByRole('heading', { name: 'Coaching result 13' });
  expect(screen.getAllByRole('heading', { name: /^Coaching result \d+$/ })).toHaveLength(1);
  expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
});

it('shows one recommendation card per slide at mobile widths', async () => {
  vi.stubEnv('MODE', 'development');
  vi.stubGlobal('matchMedia', query => ({
    matches: query === '(max-width: 639px)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    render(
      <MemoryRouter initialEntries={['/find?preview=samples']}>
        <nav aria-label="Main navigation">
          <div id="explore-navbar-filter-trigger" />
          <div id="explore-navbar-filter" />
        </nav>
        <Find />
      </MemoryRouter>,
    );
    const navbar = screen.getByRole('navigation', { name: 'Main navigation' });
    const filters = within(navbar).getByRole('button', { name: 'Search', exact: true });
    expect(screen.queryByRole('search', { name: 'Search services' })).toBeNull();
    fireEvent.click(filters);
    const sheet = screen.getByRole('search', { name: 'Search services' });
    expect(within(sheet).getByPlaceholderText('Enter service name')).toBeTruthy();
    expect(filters).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Search' }));
    expect(filters).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('search', { name: 'Search services' })).toBeNull();

    const featured = await screen.findByRole('region', { name: 'Featured services' });
    expect(within(featured).getByRole('heading', { level: 3 }).textContent).toBe('Career coaching');
    fireEvent.click(within(featured).getByRole('button', { name: /Next cards/ }));
    expect(within(featured).getByRole('heading', { level: 3 }).textContent).toBe('Design portfolio review');
    fireEvent.click(within(featured).getByRole('button', { name: /Previous cards/ }));
    expect(within(featured).getByRole('heading', { level: 3 }).textContent).toBe('Career coaching');

    const row = await screen.findByRole('region', { name: 'Trending services' });
    const first = within(row).getByRole('heading', { level: 3 }).textContent;
    fireEvent.click(within(row).getByRole('button', { name: /Next cards/ }));
    expect(within(row).getByRole('heading', { level: 3 }).textContent).not.toBe(first);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

describe('Explore search failures', () => {
  it('distinguishes a failed request from no matches and retries the same search', async () => {
    getExploreServices.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: {
      services: [{ id: 'code', title: 'Code review', hostName: 'Sample developer', hostUsername: 'sample', slug: 'code-review', price: 0 }],
      meta: { total: 1, totalPages: 1, page: 1 },
    } });
    render(<MemoryRouter initialEntries={['/find?q=coding']}><Find /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('No services found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Code review')).toBeTruthy();
    const pagination = screen.getByRole('navigation', { name: 'Pagination' });
    expect(within(pagination).getByRole('link', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(within(pagination).getByRole('link', { name: 'Next page' })).toHaveAttribute('aria-disabled', 'true');
    expect(getExploreServices).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'coding' }), expect.anything());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows no matches only after a successful empty response', async () => {
    getExploreServices.mockResolvedValue({ data: { services: [], meta: { total: 0, totalPages: 0, page: 1 } } });
    render(<MemoryRouter initialEntries={['/find?q=coding']}><Find /></MemoryRouter>);
    expect(await screen.findByText('No services found')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('filters services by category and resets pagination while keeping the search query', async () => {
  getExploreCategories.mockResolvedValue({ data: { categories: [{ slug: 'mentoring', label: 'Mentoring' }] } });
  getExploreServices.mockResolvedValue({ data: { services: [], meta: { total: 0, totalPages: 0, page: 1 } } });
  render(<MemoryRouter initialEntries={['/find?q=coding&page=2']}><Find /></MemoryRouter>);

  await screen.findByText('No services found');
  fireEvent.change(screen.getByRole('textbox', { name: 'Profession' }), { target: { value: 'Mentoring' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));

  expect(getExploreServices).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: 'coding', category: 'mentoring', page: 1 }),
    expect.anything(),
  );
});


it('waits for submission before searching for typed keywords', async () => {
  getExploreServices.mockResolvedValue({ data: { services: [], meta: { total: 0, totalPages: 0, page: 1 } } });
  render(<MemoryRouter initialEntries={['/find']}><Find /></MemoryRouter>);
  await screen.findByText('No services found');

  const query = screen.getByRole('textbox', { name: 'Name of service' });
  const submit = screen.getByRole('button', { name: 'Search' });
  fireEvent.change(query, { target: { value: 'a' } });
  fireEvent.click(submit);
  expect(screen.getByRole('alert').textContent).toContain('Enter at least 2 characters');
  expect(getExploreServices).toHaveBeenCalledTimes(1);

  fireEvent.change(query, { target: { value: 'ai' } });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 450)); });
  expect(getExploreServices).toHaveBeenCalledTimes(1);

  fireEvent.click(submit);
  expect(getExploreServices).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'ai' }), expect.anything());
});
