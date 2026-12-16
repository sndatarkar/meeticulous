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

describe('docked search', () => {
  it('shows the compact bar only once the search bar reaches the top bar', () => {
    setup();
    expect(compact()).toBeNull();
    scrollTo(-200);
    expect(compact()).toBeTruthy();
    scrollTo(300);
    expect(compact()).toBeNull();
  });

  it('summarises the search', () => {
    const { unmount } = setup();
    scrollTo(-200);
    expect(compact().textContent).toBe('yogaProfessionNagpur');
    unmount();
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    scrollTo(-200);
    expect(compact().textContent).toBe('What are you looking for?');
  });

  it('opens all filters from the compact bar and focuses the box', () => {
    setup();
    scrollTo(-200);
    fireEvent.click(compact());
    expect(compact()).toHaveAttribute('aria-expanded', 'true');
    expect(nav().getByLabelText('Price')).toBeTruthy();
    expect(document.activeElement).toBe(nav().getByRole('combobox', { name: 'Search' }));
  });

  it('Escape closes it and returns focus; an outside click and scrolling to the top close it', () => {
    setup();
    scrollTo(-200);
    fireEvent.click(compact());
    fireEvent.keyDown(nav().getByRole('combobox', { name: 'Search' }), { key: 'Escape' });
    expect(nav().queryByLabelText('Price')).toBeNull();
    expect(document.activeElement).toBe(compact());

    fireEvent.click(compact());
    fireEvent.pointerDown(document.body);
    expect(nav().queryByLabelText('Price')).toBeNull();

    fireEvent.click(compact());
    scrollTo(300);
    expect(compact()).toBeNull();
    expect(nav().queryByLabelText('Price')).toBeNull();
  });

  it('hides the original bar from assistive tech while docked, so there is one search', () => {
    setup();
    scrollTo(-200);
    expect(screen.queryAllByRole('combobox', { name: 'Search' })).toHaveLength(0);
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

  it('"Clear all" works on the start page, which has no filters', () => {
    setup({ type: null, onFilter: undefined });
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    expect(() => fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all' }))).not.toThrow();
    expect(within(sheet).getByRole('combobox').value).toBe('');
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
