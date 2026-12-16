import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import ExploreResults from '../ExploreResults';
import { getExploreServices } from '../../services/api';

vi.mock('../../services/api', () => ({
  getExploreServices: vi.fn(), logExploreClick: vi.fn(),
  getExploreSuggestions: vi.fn().mockResolvedValue({ data: { suggestions: [] } }),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({}) }));
const seo = vi.fn();
vi.mock('../../components/common/Seo', () => ({ default: props => { seo(props); return null; } }));

const card = (id, title = `Service ${id}`) => ({ id, title, hostName: 'Asha', hostUsername: 'asha', slug: id, price: 0 });
const reply = (services, { meta = {}, filters = {}, facets } = {}) => ({ data: {
  services,
  meta: { total: services.length, totalPages: services.length ? 1 : 0, page: 1, match: services.length ? 'exact' : 'none', ...meta },
  filters, facets: facets || { professions: [{ slug: 'advocate', label: 'Advocate' }], cities: ['Nagpur', 'Pune'] },
} });
const listCalls = () => getExploreServices.mock.calls.filter(([params]) => params.log !== 0);

const Where = () => {
  const location = useLocation();
  const navigate = useNavigate();
  return <><span data-testid="where">{location.pathname + location.search}</span><span data-testid="state">{JSON.stringify(location.state)}</span><button onClick={() => navigate(-1)}>Back</button></>;
};
const open = path => render(
  <MemoryRouter initialEntries={['/explore', path]} initialIndex={1}>
    <Where />
    <Routes>
      <Route path="/explore" element={<p>Start page</p>} />
      <Route path="/explore/services" element={<ExploreResults />} />
    </Routes>
  </MemoryRouter>,
);
const where = () => screen.getByTestId('where').textContent;
const robots = () => seo.mock.calls.at(-1)[0].robots;

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  getExploreServices.mockResolvedValue(reply([card('a'), card('b')]));
});

describe('<ExploreResults>', () => {
  it('moves a typed city and mode into their filters without asking for the list twice', async () => {
    getExploreServices.mockImplementation(({ q }) => Promise.resolve(reply([card('a')], { filters: {
      parsed: { text: 'yoga', location: 'Nagpur', mode: 'offline', rest: 'yoga' }, applied: { city: 'Nagpur', mode: 'offline' },
    }, meta: q ? {} : {} })));
    open('/explore/services?q=yoga+offline+in+Nagpur&utm_source=ig');
    await waitFor(() => expect(where()).toBe('/explore/services?q=yoga&city=Nagpur&mode=offline&utm_source=ig'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Services for “yoga”' })).toBeTruthy();
    expect(screen.getByText('1 service found in Nagpur')).toBeTruthy();
    expect(screen.getByLabelText('City').value).toBe('Nagpur');
    expect(screen.getByLabelText('Where').value).toBe('offline');
    expect(listCalls()).toHaveLength(1);
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('a new search keeps the filters and returns to page 1', async () => {
    open('/explore/services?q=yoga&city=Pune&page=2');
    await screen.findByText('Service a');
    const box = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(box, { target: { value: 'legal' } });
    fireEvent.submit(box.closest('form'));
    expect(where()).toBe('/explore/services?q=legal&city=Pune');
    await waitFor(() => expect(listCalls().at(-1)[0]).toMatchObject({ q: 'legal', city: 'Pune', page: 1, limit: 12 }));
  });

  it('choosing a filter updates the address and the results', async () => {
    open('/explore/services?q=yoga');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: 'free' } });
    expect(where()).toBe('/explore/services?q=yoga&price=free');
    await waitFor(() => expect(listCalls().at(-1)[0]).toMatchObject({ price: 'free' }));
  });

  it('searching the same words again adds nothing to Back', async () => {
    open('/explore/services?q=yoga');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Pune' } });
    fireEvent.submit(screen.getByRole('combobox', { name: 'Search' }).closest('form'));
    expect(where()).toBe('/explore/services?q=yoga&city=Pune');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('a filter also searches the words still in the box', async () => {
    open('/explore/services');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'yoga' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Nagpur' } });
    expect(where()).toBe('/explore/services?q=yoga&city=Nagpur');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('clearing also drops words that were never searched', async () => {
    open('/explore/services?city=Pune');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'yoga' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(screen.getByRole('combobox', { name: 'Search' }).value).toBe('');
  });

  it('a filter keeps the scroll position, so the docked panel stays open', async () => {
    open('/explore/services');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Pune' } });
    expect(screen.getByTestId('state').textContent).toBe('{"keepScroll":true}');
  });

  it('a page past the end shows the last page instead of "no matches"', async () => {
    getExploreServices.mockImplementation(({ page }) => Promise.resolve(reply(page > 2 ? [] : [card('last')], { meta: { total: 22, totalPages: 2, page } })));
    open('/explore/services?q=yoga&page=999');
    expect(await screen.findByText('Service last')).toBeTruthy();
    expect(where()).toBe('/explore/services?q=yoga&page=2');
    expect(screen.queryByText('No services match yet')).toBeNull();
  });

  it('shows the service filter of a directory link, and a new search drops it', async () => {
    open('/explore/services?category=photographer&service=wedding-photography');
    await screen.findByText('Service a');
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: wedding photography' }));
    expect(where()).toBe('/explore/services?category=photographer');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('a new search inside a directory link is not limited to that one service', async () => {
    open('/explore/services?category=photographer&service=wedding-photography');
    await screen.findByText('Service a');
    const box = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(box, { target: { value: 'portrait' } });
    fireEvent.submit(box.closest('form'));
    expect(where()).toBe('/explore/services?q=portrait&category=photographer');
  });

  it('"Clear search and filters" empties both', async () => {
    open('/explore/services?q=yoga&price=free&utm_source=ig');
    fireEvent.click(await screen.findByRole('button', { name: 'Clear search and filters' }));
    expect(where()).toBe('/explore/services?utm_source=ig');
    expect(await screen.findByRole('heading', { level: 1, name: 'All services' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear search and filters' })).toBeNull();
  });

  it('says when it shows online services because the city has none', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')], {
      meta: { match: 'relaxed_location' }, filters: { applied: { city: 'Delhi', mode: '' } },
    }));
    open('/explore/services?q=yoga&city=Delhi');
    expect((await screen.findByRole('status')).textContent)
      .toBe('No services in Delhi yet. Showing online services you can book from anywhere.');
    expect(screen.queryByText(/found in Delhi/)).toBeNull();
    expect(screen.getByLabelText('City').selectedOptions[0].textContent).toBe('Delhi');
  });

  it('separates a failed request from no matches, and retries the same search', async () => {
    getExploreServices.mockRejectedValueOnce(new Error('Network Error'));
    open('/explore/services?q=coding');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('No services match yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Service a')).toBeTruthy();
    expect(listCalls().at(-1)[0]).toMatchObject({ q: 'coding' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('treats a rate-limited empty answer as "try again", not as no matches', async () => {
    getExploreServices.mockResolvedValueOnce({ data: { services: [], meta: { total: 0, totalPages: 0, rateLimited: true }, filters: {} } });
    open('/explore/services?q=coding');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Service a')).toBeTruthy();
  });

  it('says so when nothing matches', async () => {
    getExploreServices.mockResolvedValue(reply([]));
    open('/explore/services?q=coding');
    expect(await screen.findByText('No services match yet')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows more services below a search, without repeats and without logging', async () => {
    getExploreServices.mockImplementation(({ log }) => Promise.resolve(log === 0
      ? reply([card('a'), ...Array.from({ length: 11 }, (_, i) => card(`more${i}`))]) : reply([card('a')])));
    open('/explore/services?q=yoga');
    const more = await screen.findByRole('region', { name: 'More services to explore' });
    expect(within(more).getAllByRole('heading', { level: 3 })).toHaveLength(8);
    expect(within(more).queryByText('Service a')).toBeNull();
    expect(getExploreServices).toHaveBeenCalledWith(expect.objectContaining({ log: 0, limit: 12 }), expect.anything());
  });

  it('leaves that section out while browsing', async () => {
    open('/explore/services');
    await screen.findByText('Service a');
    expect(screen.queryByRole('region', { name: 'More services to explore' })).toBeNull();
    expect(getExploreServices).toHaveBeenCalledTimes(1);
  });

  it('links to page 2 of the same search', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')], { meta: { total: 13, totalPages: 2 } }));
    open('/explore/services?q=coaching');
    expect(await screen.findByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/explore/services?q=coaching&page=2');
  });

  it('keeps the last search for the start page', async () => {
    open('/explore/services?q=yoga&city=Pune');
    await screen.findByText('Service a');
    expect(JSON.parse(sessionStorage.getItem('meeticulous:explore-search:guest'))).toEqual({ q: 'yoga', city: 'Pune' });
  });

  it('only the plain, non-empty page is indexable', async () => {
    const { unmount } = open('/explore/services');
    await screen.findByText('Service a');
    expect(robots()).toBeUndefined();
    unmount();
    const searched = open('/explore/services?q=yoga');
    await screen.findByText('Service a');
    expect(robots()).toBe('noindex, follow');
    searched.unmount();
    getExploreServices.mockResolvedValue(reply([]));
    open('/explore/services');
    await screen.findByText('No services match yet');
    expect(robots()).toBe('noindex, follow');
  });

  it('works against an API that does not send facets or parsed words yet', async () => {
    getExploreServices.mockResolvedValue({ data: { services: [card('a')], meta: { total: 1, totalPages: 1 }, filters: { parsed: { text: 'yoga', location: 'Pune', mode: '' } } } });
    open('/explore/services?q=yoga+in+Pune');
    expect(await screen.findByText('Service a')).toBeTruthy();
    expect(where()).toBe('/explore/services?q=yoga+in+Pune');
  });
});
