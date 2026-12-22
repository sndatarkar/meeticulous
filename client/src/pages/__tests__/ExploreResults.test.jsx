import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import ExploreResults from '../ExploreResults';
import { OPEN_TYPES, TYPES } from '../../config/exploreTypes';
import { EXPLORE_FAQS } from '../../data/exploreFaqs';
import { getExploreServices } from '../../services/api';
import { pick, valueOf } from '../../components/explore/__tests__/filters';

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
      {OPEN_TYPES.map(type => <Route key={type} path={`/explore/${type}`} element={<ExploreResults type={type} />} />)}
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
  it.each(OPEN_TYPES)('answers common questions under plain %s, and not under a search', async (type) => {
    const { unmount } = open(`/explore/${type}`);
    const { title, faqs } = EXPLORE_FAQS[type];
    const help = await screen.findByRole('region', { name: title });
    expect(within(help).getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(faqs.map(f => f.q));
    expect(JSON.stringify(seo.mock.calls.at(-1)[0].jsonLd)).toContain('FAQPage');
    unmount();
    open(`/explore/${type}?q=seo`);
    await waitFor(() => expect(robots()).toBe('noindex, follow'));
    expect(screen.queryByRole('region', { name: title })).toBeNull();
    expect(JSON.stringify(seo.mock.calls.at(-1)[0].jsonLd)).not.toContain('FAQPage');
  });

  it('moves a typed city and mode into their filters without asking for the list twice', async () => {
    getExploreServices.mockImplementation(({ q }) => Promise.resolve(reply([card('a')], { filters: {
      parsed: { text: 'yoga', location: 'Nagpur', mode: 'offline', rest: 'yoga' }, applied: { city: 'Nagpur', mode: 'offline' },
    }, meta: q ? {} : {} })));
    open('/explore/services?q=yoga+offline+in+Nagpur&utm_source=ig');
    await waitFor(() => expect(where()).toBe('/explore/services?q=yoga&city=Nagpur&mode=offline&utm_source=ig'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Services for “yoga”' })).toBeTruthy();
    expect(screen.getByText('1 service found in Nagpur')).toBeTruthy();
    expect(valueOf('City')).toBe('Nagpur');
    expect(valueOf('Where')).toBe('In person');
    expect(listCalls()).toHaveLength(1);
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('price, profession and type read from the words move into their filters, without a second request', async () => {
    getExploreServices.mockResolvedValue({ data: { type: 'products', items: [card('a')], meta: { total: 1, totalPages: 1, match: 'exact', counts: {} },
      facets: { professions: [{ slug: 'advocate', label: 'Advocate' }], cities: [], kinds: [{ value: 'pdf', label: 'PDF' }] },
      filters: { parsed: { text: 'will', location: '', mode: '', rest: 'will' }, applied: { city: '', mode: '', price: 'free', category: 'advocate', service: '', kind: 'pdf' } } } });
    open('/explore/products?q=free+advocate+will+pdf');
    await waitFor(() => expect(where()).toBe('/explore/products?q=will&category=advocate&price=free&kind=pdf'));
    expect(valueOf('Price')).toBe('Free');
    expect(valueOf('Type')).toBe('PDF');
    expect(listCalls()).toHaveLength(1);
  });

  it('a filter read from the words goes when new words are searched; one the guest chose stays', async () => {
    getExploreServices.mockImplementation(({ q }) => Promise.resolve({ data: { ...reply([card('a')]).data, type: 'services',
      filters: q === 'free advocate' ? { parsed: { text: '', location: '', mode: '', rest: '' }, applied: { city: '', mode: '', price: 'free', category: 'advocate', service: '', kind: '' } } : {} } }));
    open('/explore/services?city=Pune&q=free+advocate');
    await waitFor(() => expect(where()).toBe('/explore/services?category=advocate&city=Pune&price=free'));
    pick('Price', 'Under ₹1,000'); // now the guest's own
    await waitFor(() => expect(where()).toContain('price=under-1000'));
    const box = screen.getByRole('combobox', { name: 'Search' });
    fireEvent.change(box, { target: { value: 'yoga' } });
    fireEvent.submit(box.closest('form'));
    await waitFor(() => expect(where()).toBe('/explore/services?q=yoga&city=Pune&price=under-1000'));
  });

  it('that is remembered across tabs too', async () => {
    const answer = { ...reply([card('a')]).data, filters: { parsed: { text: 'will', location: '', mode: '', rest: 'will' }, applied: { price: 'free' } } };
    getExploreServices.mockImplementation(({ type }) => Promise.resolve({ data: { ...answer, type: type === 'auto' ? 'courses' : type, items: [card('a')] } }));
    open('/explore/services?q=free+will');
    await waitFor(() => expect(where()).toBe('/explore/services?q=will&price=free'));
    fireEvent.click(screen.getByRole('link', { name: /^Courses/ }));
    await waitFor(() => expect(where()).toBe('/explore/courses?q=will&price=free'));
    const box = screen.getByRole('combobox', { name: 'Search' });
    getExploreServices.mockReturnValue(new Promise(() => {}));
    fireEvent.change(box, { target: { value: 'yoga' } });
    fireEvent.submit(box.closest('form'));
    expect(where()).toBe('/explore/courses?q=yoga');
  });

  it('with only a profession, the heading names it', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')]));
    open('/explore/services?category=advocate');
    expect(await screen.findByRole('heading', { level: 1, name: 'Advocate services' })).toBeTruthy();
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
    pick('Price', 'Free');
    expect(where()).toBe('/explore/services?q=yoga&price=free');
    await waitFor(() => expect(listCalls().at(-1)[0]).toMatchObject({ price: 'free' }));
  });

  it('searching the same words again adds nothing to Back', async () => {
    open('/explore/services?q=yoga');
    await screen.findByText('Service a');
    pick('City', 'Pune');
    fireEvent.submit(screen.getByRole('combobox', { name: 'Search' }).closest('form'));
    expect(where()).toBe('/explore/services?q=yoga&city=Pune');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('a filter also searches the words still in the box', async () => {
    open('/explore/services');
    await screen.findByText('Service a');
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'yoga' } });
    pick('City', 'Nagpur');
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
    pick('City', 'Pune');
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

  it('says which words were searched after a typing error', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')], { meta: { corrected: 'mock interview' } }));
    open('/explore/services?q=mocinterview');
    expect((await screen.findByRole('status')).textContent).toBe('Showing results for mock interview.');
  });

  it('says when it shows online services because the city has none', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')], {
      meta: { match: 'relaxed_location' }, filters: { applied: { city: 'Delhi', mode: '' } },
    }));
    open('/explore/services?q=yoga&city=Delhi');
    expect((await screen.findByRole('status')).textContent)
      .toBe('No services in Delhi yet. Showing online services you can book from anywhere.');
    expect(screen.queryByText(/found in Delhi/)).toBeNull();
    expect(valueOf('City')).toBe('Delhi');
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

// An API that answers for the type asked; `auto` picks `chosen`.
const typed = ({ chosen, counts = { services: 2, hosts: 1, courses: 1, products: 2 }, meta, filters } = {}) => params => {
  const type = params.type === 'auto' ? chosen || params.prefer : params.type;
  const items = [{ ...card(`${type}-1`, `${type} result`), profession: 'Advocate', serviceCount: 1 }];
  return Promise.resolve({ data: { type, items, filters: filters || {}, facets: { professions: [], cities: ['Nagpur'], kinds: [] },
    meta: { total: 1, totalPages: 1, page: 1, match: 'exact', counts, ...meta } } });
};
const tab = name => screen.getByRole('link', { name: new RegExp(`^${name}`) });
const searchFor = words => {
  const box = screen.getByRole('combobox', { name: 'Search' });
  fireEvent.change(box, { target: { value: words } });
  fireEvent.submit(box.closest('form'));
};

describe('<ExploreResults> across pages', () => {
  it('switching tabs never shows the previous page’s cards, nor "nothing here"', async () => {
    getExploreServices.mockImplementation(typed());
    open('/explore/services?q=seo');
    await screen.findByText('services result');
    let answer;
    getExploreServices.mockImplementation(() => new Promise(resolve => { answer = resolve; }));
    fireEvent.click(tab('Courses'));
    expect(where()).toBe('/explore/courses?q=seo');
    expect(screen.queryByText('services result')).toBeNull();
    expect(screen.queryByText(/No courses match/)).toBeNull();
    expect(robots()).toBe('noindex, follow');
    answer(await typed()({ type: 'courses' }));
    expect(await screen.findByText('courses result')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Courses for “seo”' })).toBeTruthy();
  });

  it('a late answer for the previous tab is ignored', async () => {
    const waiting = {};
    getExploreServices.mockImplementation(params => new Promise(resolve => { waiting[params.type] = resolve; }));
    open('/explore/services');
    fireEvent.click(tab('Products'));
    waiting.products(await typed()({ type: 'products' }));
    await screen.findByText('products result');
    waiting.services(await typed()({ type: 'services' }));
    await new Promise(resolve => { setTimeout(resolve, 20); });
    expect(screen.queryByText('services result')).toBeNull();
  });

  it('an API that answers with another type is a failure to retry, not endless loading', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')])); // an older API: services, and no type
    open('/explore/courses');
    expect(await screen.findByText('We couldn’t load the courses')).toBeTruthy();
    expect(screen.queryByText('Service a')).toBeNull();
  });

  it('a chosen profession keeps its name while the next tab loads', async () => {
    getExploreServices.mockResolvedValue(reply([card('a')]));
    open('/explore/services?category=advocate');
    await screen.findByText('Service a');
    getExploreServices.mockReturnValue(new Promise(() => {}));
    fireEvent.click(tab('Courses'));
    expect(valueOf('Profession')).toBe('Advocate');
  });

  it('City returns after visiting Courses, where it does nothing', async () => {
    getExploreServices.mockImplementation(typed());
    open('/explore/services?city=Nagpur');
    await screen.findByText('services result');
    fireEvent.click(tab('Courses'));
    await screen.findByText('courses result');
    expect(screen.queryByRole('combobox', { name: 'City' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'All courses' })).toBeTruthy();
    expect(screen.getByText('1 course found')).toBeTruthy();
    expect(screen.queryByText('Clear search and filters')).toBeNull();
    fireEvent.click(tab('Services'));
    await screen.findByText('services result');
    expect(valueOf('City')).toBe('Nagpur');
  });

  it('no matches: offers the pages that have some', async () => {
    getExploreServices.mockResolvedValue({ data: { type: 'courses', items: [], filters: {},
      meta: { total: 0, totalPages: 0, match: 'none', counts: { services: 0, hosts: 0, courses: 0, products: 2 } } } });
    open('/explore/courses?q=resume');
    expect(await screen.findByText('No courses match yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See 2 products' })).toHaveAttribute('href', '/explore/products?q=resume');
    expect(screen.queryByRole('link', { name: /See \d+ services/ })).toBeNull();
  });

  it('a fallback keeps its note and drops the "found" line', async () => {
    getExploreServices.mockImplementation(typed({ meta: { match: 'relaxed_location' }, filters: { applied: { city: 'Delhi', mode: '' } } }));
    open('/explore/hosts?city=Delhi');
    expect(await screen.findByText('No hosts in Delhi yet. Showing hosts you can book online from anywhere.')).toBeTruthy();
    expect(screen.queryByText(/found/)).toBeNull();
  });

  it.each(OPEN_TYPES)('%s has its own title, canonical and breadcrumb', async type => {
    getExploreServices.mockImplementation(typed());
    open(`/explore/${type}`);
    await screen.findByRole('heading', { name: type === 'hosts' ? 'Asha' : `${type} result` });
    const { title, canonical, jsonLd, robots: index } = seo.mock.calls.at(-1)[0];
    expect(title).toBe(TYPES[type].title);
    expect(canonical).toMatch(new RegExp(`/explore/${type}$`));
    expect(JSON.stringify(jsonLd)).toContain(TYPES[type].label);
    expect(index).toBeUndefined();
  });

  it('an address with a city stays out of Google even on Courses', async () => {
    getExploreServices.mockImplementation(typed());
    open('/explore/courses?city=Nagpur');
    await screen.findByText('courses result');
    expect(robots()).toBe('noindex, follow');
  });

  it('"More courses to explore" asks for courses', async () => {
    getExploreServices.mockImplementation(params => (params.log === 0
      ? Promise.resolve({ data: { type: params.type, items: [card('m', 'More one')], meta: {} } }) : typed()(params)));
    open('/explore/courses?q=seo');
    expect(await screen.findByRole('heading', { name: 'More courses to explore' })).toBeTruthy();
    expect(getExploreServices).toHaveBeenCalledWith(expect.objectContaining({ type: 'courses', log: 0 }), expect.anything());
  });
});

describe('a new search from a results page', () => {
  it('stays when this page has matches', async () => {
    getExploreServices.mockImplementation(typed());
    open('/explore/courses');
    await screen.findByText('courses result');
    searchFor('seo');
    await waitFor(() => expect(listCalls().at(-1)[0]).toMatchObject({ type: 'auto', prefer: 'courses', q: 'seo' }));
    expect(where()).toBe('/explore/courses?q=seo');
  });

  it('opens the page that fits with one request, and Back returns here', async () => {
    getExploreServices.mockImplementation(typed({ chosen: 'products' }));
    open('/explore/courses?utm_source=ig');
    await waitFor(() => expect(listCalls()).toHaveLength(1));
    searchFor('resume template');
    await waitFor(() => expect(where()).toBe('/explore/products?q=resume+template&utm_source=ig'));
    expect(await screen.findByText('products result')).toBeTruthy();
    expect(listCalls()).toHaveLength(2);
    fireEvent.click(screen.getByText('Back'));
    expect(where()).toBe('/explore/courses?utm_source=ig');
  });

  it('choosing a filter with unsearched words in the box never moves the guest', async () => {
    getExploreServices.mockImplementation(typed({ chosen: 'products' }));
    open('/explore/services');
    await screen.findByText('services result');
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'resume template' } });
    pick('Price', 'Free');
    await waitFor(() => expect(listCalls().at(-1)[0]).toMatchObject({ type: 'services', q: 'resume template', price: 'free' }));
    expect(where()).toBe('/explore/services?q=resume+template&price=free');
  });

  it('a shared link is never moved', async () => {
    getExploreServices.mockImplementation(typed({ chosen: 'products' }));
    open('/explore/courses?q=resume+template');
    expect(await screen.findByText('courses result')).toBeTruthy();
    expect(listCalls()[0][0]).toMatchObject({ type: 'courses' });
    expect(listCalls()[0][0].prefer).toBeUndefined();
  });

  it('a typed city becomes the City filter on the page that opens, without another request', async () => {
    getExploreServices.mockImplementation(typed({ chosen: 'hosts', filters: {
      parsed: { text: 'asha', location: 'Nagpur', mode: '', rest: 'asha' }, applied: { city: 'Nagpur', mode: '' } } }));
    open('/explore/courses');
    await waitFor(() => expect(listCalls()).toHaveLength(1));
    searchFor('asha in Nagpur');
    await waitFor(() => expect(where()).toBe('/explore/hosts?q=asha&city=Nagpur'));
    expect(listCalls()).toHaveLength(2);
  });
});
