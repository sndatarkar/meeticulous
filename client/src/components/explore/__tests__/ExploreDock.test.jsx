import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExploreSearch from '../ExploreSearch';

vi.mock('../../../services/api', () => ({ getExploreSuggestions: vi.fn().mockResolvedValue({ data: { suggestions: [] } }) }));

const FILTERS = { q: 'yoga', category: '', service: '', city: 'Nagpur', mode: '', price: '', page: 1 };
const FACETS = { professions: [], cities: ['Nagpur'] };
const onSearch = vi.fn();
const onFilter = vi.fn();
let top;

const setup = (props = {}) => render(
  <MemoryRouter>
    <header>
      <nav aria-label="Main navigation">
        <div data-navbar-main-row=""><div id="explore-navbar-filter-trigger" /></div>
        <div id="explore-navbar-filter" />
      </nav>
    </header>
    <main><ExploreSearch type="services" filters={FILTERS} facets={FACETS} onSearch={onSearch} onFilter={onFilter} {...props} /></main>
  </MemoryRouter>,
);
const scrollTo = value => act(() => { top = value; window.dispatchEvent(new Event('scroll')); });
const nav = () => within(screen.getByRole('navigation', { name: 'Main navigation' }));
const compact = () => nav().queryByRole('button', { name: /^Edit search/ });

beforeEach(() => {
  vi.clearAllMocks();
  top = 300;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    if (this.hasAttribute('data-navbar-main-row')) return { top: 0, bottom: 64, left: 0, width: 1200, height: 64 };
    return { top, bottom: top + 80, left: 0, width: 900, height: 80 };
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const bar = () => nav().queryByRole('search');

describe('docked search', () => {
  it('shows the bar only once the page’s own bar reaches the top', () => {
    setup();
    expect(bar()).toBeNull();
    scrollTo(-200);
    expect(bar()).toBeTruthy();
    scrollTo(300);
    expect(bar()).toBeNull();
  });

  it('splits into the words and the main filters, ready to use', () => {
    setup();
    scrollTo(-200);
    expect(nav().getByRole('combobox', { name: 'Search' }).value).toBe('yoga');
    expect(nav().getByLabelText('City').value).toBe('Nagpur');
    expect(nav().getByLabelText('Profession').selectedOptions[0].textContent).toBe('Profession'); // names itself until chosen
    expect(nav().queryByLabelText('Where')).toBeNull(); // left out for room...
    fireEvent.change(nav().getByLabelText('Price'), { target: { value: 'free' } });
    expect(onFilter).toHaveBeenCalledWith({ price: 'free' });
  });

  it('never hides a filter that is on', () => {
    setup({ filters: { ...FILTERS, mode: 'online' } });
    scrollTo(-200);
    expect(nav().getByLabelText('Where').value).toBe('online'); // ...unless it is set
  });

  it('a page with three filters shows all three', () => {
    setup({ type: 'products', filters: { ...FILTERS, city: '' } });
    scrollTo(-200);
    expect(nav().getAllByRole('combobox')).toHaveLength(4);
  });

  it('searches from the bar, and one letter says why not', () => {
    setup();
    scrollTo(-200);
    const box = nav().getByRole('combobox', { name: 'Search' });
    fireEvent.change(box, { target: { value: 'l' } });
    fireEvent.submit(bar());
    expect(nav().getByRole('alert').textContent).toMatch(/at least 2/);
    fireEvent.change(box, { target: { value: 'legal' } });
    fireEvent.submit(bar());
    expect(onSearch).toHaveBeenCalledWith('legal');
  });

  it('the start page gets the same bar, with the Services filters', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    expect(screen.queryByLabelText('City')).toBeNull(); // one simple box at the top
    scrollTo(-200);
    fireEvent.change(nav().getByLabelText('City'), { target: { value: 'Nagpur' } });
    expect(onFilter).toHaveBeenCalledWith({ city: 'Nagpur' });
  });

  it('hides the original bar from assistive tech while docked, so there is one search', () => {
    setup();
    scrollTo(-200);
    expect(screen.queryAllByRole('combobox', { name: 'Search' })).toHaveLength(1);
  });
});

describe('docked search on phones', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', query => ({
    matches: query === '(max-width: 639px)', addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })));

  it('opens a full-screen sheet with the same filters and locks the page behind it', () => {
    setup();
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    for (const name of ['Profession', 'City', 'Where', 'Price']) expect(within(sheet).getByLabelText(name)).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close search' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('searching from the sheet closes it', () => {
    setup();
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    fireEvent.change(within(sheet).getByRole('combobox', { name: 'Search' }), { target: { value: 'legal' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Search' }));
    expect(onSearch).toHaveBeenCalledWith('legal');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the start page’s sheet offers the Services filters too', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    scrollTo(-200);
    expect(compact().textContent).toBe('What are you looking for?');
    fireEvent.click(compact());
    for (const name of ['Profession', 'City', 'Where', 'Price']) expect(within(screen.getByRole('dialog', { name: 'Search' })).getByLabelText(name)).toBeTruthy();
  });

  it('on the start page the sheet gathers filters, and Search uses them all', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = () => within(screen.getByRole('dialog', { name: 'Search' }));
    fireEvent.change(sheet().getByLabelText('City'), { target: { value: 'Nagpur' } });
    fireEvent.change(sheet().getByLabelText('Price'), { target: { value: 'free' } });
    expect(onFilter).not.toHaveBeenCalled();
    expect(sheet().getByLabelText('City').value).toBe('Nagpur');
    fireEvent.change(sheet().getByRole('combobox', { name: /looking for/ }), { target: { value: 'seo' } });
    fireEvent.click(sheet().getByRole('button', { name: 'Search' }));
    expect(onFilter).toHaveBeenCalledWith({ city: 'Nagpur', price: 'free', q: 'seo' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(compact());
    expect(sheet().getByLabelText('City').value).toBe(''); // used up
  });

  it('"Clear all" works on the start page, even with nothing to clear', () => {
    setup({ type: null, onFilter: undefined });
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    expect(() => fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all' }))).not.toThrow();
    expect(within(sheet).getByRole('combobox', { name: /looking for|Search/ }).value).toBe('');
  });

  it('"Clear all" empties the box and every filter', () => {
    setup();
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all' }));
    expect(within(sheet).getByRole('combobox', { name: 'Search' }).value).toBe('');
    expect(onFilter).toHaveBeenCalledWith({ q: '', category: '', service: '', city: '', mode: '', price: '', kind: '' });
  });
});
