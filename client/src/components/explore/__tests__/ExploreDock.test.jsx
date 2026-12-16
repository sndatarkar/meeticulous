import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExploreSearch from '../ExploreSearch';
import { filter, pick, valueOf } from './filters';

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
      </nav>
    </header>
    <main><ExploreSearch type="services" filters={FILTERS} facets={FACETS} onSearch={onSearch} onFilter={onFilter} {...props} /></main>
  </MemoryRouter>,
);
// The bar's place in the page is 300px down; `value` is how far that is from the top now.
const scrollTo = value => act(() => { top = value; window.scrollY = 300 - value; window.dispatchEvent(new Event('scroll')); });
const nav = () => within(screen.getByRole('navigation', { name: 'Main navigation' }));
const compact = () => nav().queryByRole('button', { name: /^Edit search/ });

beforeEach(() => {
  vi.clearAllMocks();
  top = 300;
  window.scrollY = 0;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    if (this.hasAttribute('data-navbar-main-row')) return { top: 0, bottom: 64, left: 0, width: 1200, height: 64 };
    return { top, bottom: top + 80, left: 0, width: 900, height: 80 };
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const bar = () => document.querySelector('.xs-bar');
const progress = () => document.querySelector('.xs-dock').style.getPropertyValue('--p');
const box = () => screen.getByRole('combobox', { name: /^Search$|looking for/ });

describe('the bar, in the page and in the top bar', () => {
  it('follows the scroll: in the page, part of the way, in the top bar, and back', () => {
    setup();
    const same = bar();
    expect(progress()).toBe('0.0000');
    scrollTo(60); // halfway through the last 120px
    expect(progress()).toBe('0.5000');
    scrollTo(0);
    expect(progress()).toBe('1.0000');
    expect(bar()).toBe(same); // never a second bar taking over
    scrollTo(300);
    expect(progress()).toBe('0.0000');
  });

  it('the top bar follows along, and is left clean when the page goes', () => {
    const { unmount } = setup();
    const top = screen.getByRole('navigation', { name: 'Main navigation' });
    scrollTo(-200);
    expect(top.style.getPropertyValue('--p')).toBe('1.0000');
    unmount();
    expect(top.style.getPropertyValue('--p')).toBe('');
  });

  it('with reduced motion it is either here or there', () => {
    vi.stubGlobal('matchMedia', query => ({ matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
    setup();
    scrollTo(10);
    expect(progress()).toBe('0.0000');
    scrollTo(0);
    expect(progress()).toBe('1.0000');
  });

  it('keeps the words being typed, and the focus, on the way', () => {
    setup();
    box().focus();
    fireEvent.change(box(), { target: { value: 'legal ad' } });
    scrollTo(-200);
    expect(box().value).toBe('legal ad');
    expect(document.activeElement).toBe(box());
  });

  it('every filter works from the top bar', () => {
    setup();
    scrollTo(-200);
    expect(valueOf('City')).toBe('Nagpur');
    expect(filter('Profession').querySelector('.xs-label').textContent).toBe('Profession');
    pick('Price', 'Free');
    expect(onFilter).toHaveBeenCalledWith({ price: 'free' });
  });

  it('searches from the top bar, and one letter says why not', () => {
    setup();
    scrollTo(-200);
    fireEvent.change(box(), { target: { value: 'l' } });
    fireEvent.submit(box().closest('form'));
    expect(screen.getByRole('alert').textContent).toMatch(/at least 2/);
    fireEvent.change(box(), { target: { value: 'legal' } });
    fireEvent.submit(box().closest('form'));
    expect(onSearch).toHaveBeenCalledWith('legal');
  });

  it('the start page: words only, joined by the Services filters in the top bar', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    scrollTo(100); // still folding out
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    scrollTo(-200);
    expect(screen.getAllByRole('combobox')).toHaveLength(5);
    pick('City', 'Nagpur');
    expect(onFilter).toHaveBeenCalledWith({ city: 'Nagpur' });
  });
});

describe('the filter menu', () => {
  const menu = () => document.querySelector('.xs-menu');
  const openFilter = () => screen.getAllByRole('combobox').filter(item => item.getAttribute('aria-expanded') === 'true').map(item => item.getAttribute('aria-label'));
  const key = (name, value) => fireEvent.keyDown(filter(name), { key: value });
  const pointed = name => document.getElementById(filter(name).getAttribute('aria-activedescendant'))?.textContent;

  it('is one menu: going to another filter moves it there', () => {
    setup();
    fireEvent.click(filter('City'));
    const same = menu();
    expect(openFilter()).toEqual(['City']);
    expect(same.hasAttribute('data-gliding')).toBe(false); // the first time it opens in place
    fireEvent.click(filter('Price'));
    expect(openFilter()).toEqual(['Price']);
    expect(menu()).toBe(same);
    expect(same.hasAttribute('data-gliding')).toBe(true);
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['Any price', 'Free', 'Under ₹1,000', '₹1,000 and up']);
  });

  it('closes on a second click, outside, on choosing, and when the bar moves', () => {
    setup();
    for (const leave of [() => fireEvent.click(filter('City')), () => fireEvent.pointerDown(document.body), () => pick('City', 'Any city'), () => scrollTo(-200)]) {
      if (!openFilter().length) fireEvent.click(filter('City'));
      if (leave.toString().includes('pick')) fireEvent.click(filter('City')); // pick opens it itself
      leave();
      expect(openFilter()).toEqual([]);
      expect(screen.queryByRole('option')).toBeNull();
    }
    expect(onFilter).toHaveBeenCalledWith({ city: '' });
  });

  it('works from the keyboard, without motion', () => {
    setup();
    key('Price', 'ArrowDown');
    expect(openFilter()).toEqual(['Price']);
    expect(menu().hasAttribute('data-instant')).toBe(true);
    expect(pointed('Price')).toBe('Any price');
    key('Price', 'ArrowDown');
    expect(pointed('Price')).toBe('Free');
    key('Price', 'End');
    expect(pointed('Price')).toBe('₹1,000 and up');
    key('Price', 'Home'); key('Price', 'ArrowUp');
    expect(pointed('Price')).toBe('Any price');
    key('Price', 'u');
    expect(pointed('Price')).toBe('Under ₹1,000');
    expect(onFilter).not.toHaveBeenCalled(); // moving is not choosing
    key('Price', 'Enter');
    expect(onFilter).toHaveBeenCalledWith({ price: 'under-1000' });
    expect(openFilter()).toEqual([]);
    key('City', 'n');
    expect(pointed('City')).toBe('Nagpur');
    key('City', 'Escape');
    expect(openFilter()).toEqual([]);
    expect(onFilter).toHaveBeenCalledTimes(1);
  });

  it('marks the chosen option', () => {
    setup();
    fireEvent.click(filter('City'));
    expect(screen.getByRole('option', { selected: true }).textContent).toBe('Nagpur');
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
    for (const name of ['Profession', 'City', 'Where', 'Price']) expect(within(sheet).getByRole('group', { name })).toBeTruthy();
    expect(document.documentElement.style.overflow).toBe('hidden');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close search' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('in the page, a button says how many filters are on and opens the sheet', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Filters, 1 on' }));
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeTruthy();
  });

  it('a long list shows a few first, and always the chosen one', () => {
    const professions = Array.from({ length: 20 }, (_, i) => ({ slug: `p${i}`, label: `Job ${i}` }));
    setup({ facets: { ...FACETS, professions }, filters: { ...FILTERS, category: 'p15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filters, 2 on' }));
    const group = within(screen.getByRole('group', { name: 'Profession' }));
    expect(group.getAllByRole('radio')).toHaveLength(9);
    expect(group.getByRole('radio', { name: 'Job 15' }).checked).toBe(true);
    fireEvent.click(group.getByRole('button', { name: 'Show all 20' }));
    expect(group.getAllByRole('radio')).toHaveLength(21);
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
    for (const name of ['Profession', 'City', 'Where', 'Price']) expect(within(screen.getByRole('dialog', { name: 'Search' })).getByRole('group', { name })).toBeTruthy();
  });

  it('on the start page the sheet gathers filters, and Search uses them all', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = () => within(screen.getByRole('dialog', { name: 'Search' }));
    fireEvent.click(sheet().getByRole('radio', { name: 'Nagpur' }));
    fireEvent.click(sheet().getByRole('radio', { name: 'Free' }));
    expect(onFilter).not.toHaveBeenCalled();
    expect(sheet().getByRole('radio', { name: 'Nagpur' }).checked).toBe(true);
    fireEvent.change(sheet().getByRole('combobox', { name: /looking for/ }), { target: { value: 'seo' } });
    fireEvent.click(sheet().getByRole('button', { name: 'Search' }));
    expect(onFilter).toHaveBeenCalledWith({ city: 'Nagpur', price: 'free', q: 'seo' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(compact());
    expect(sheet().getByRole('radio', { name: 'Any city' }).checked).toBe(true); // used up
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
