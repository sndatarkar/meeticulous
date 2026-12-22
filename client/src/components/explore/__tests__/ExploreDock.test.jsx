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
const box = () => screen.getByRole('combobox', { name: /^Search$|do you need/ });

describe('the bar, in the page and in the top bar', () => {
  it('follows the scroll: in the page, part of the way, in the top bar, and back', () => {
    setup();
    const same = bar();
    expect(progress()).toBe('0.000');
    scrollTo(60); // halfway through the last 120px
    expect(progress()).toBe('0.500');
    scrollTo(0);
    expect(progress()).toBe('1.000');
    expect(bar()).toBe(same); // never a second bar taking over
    scrollTo(300);
    expect(progress()).toBe('0.000');
  });

  it('the top bar follows along, and is left clean when the page goes', () => {
    const { unmount } = setup();
    const top = screen.getByRole('navigation', { name: 'Main navigation' });
    scrollTo(-200);
    expect(top.style.getPropertyValue('--edge')).toBe('1.00');
    unmount();
    expect(top.style.getPropertyValue('--edge')).toBe('');
  });

  it('is marked once it is in the top bar, so an open list can dim the page behind it', () => {
    setup();
    const dock = document.querySelector('.xs-dock');
    expect(dock.nextElementSibling.className).toBe('xs-scrim');
    scrollTo(60);
    expect(dock.hasAttribute('data-docked')).toBe(false);
    scrollTo(0);
    expect(dock.hasAttribute('data-docked')).toBe(true);
    scrollTo(300);
    expect(dock.hasAttribute('data-docked')).toBe(false);
  });

  it('is pinned once it has long been at rest, so the footer cannot push it out', () => {
    setup();
    const dock = document.querySelector('.xs-dock');
    scrollTo(-150);
    expect(dock.hasAttribute('data-held')).toBe(false);
    scrollTo(-900);
    expect(dock.hasAttribute('data-held')).toBe(true);
    expect(dock.previousElementSibling.style.height).not.toBe(''); // its room in the page stays
    scrollTo(0);
    expect(dock.hasAttribute('data-held')).toBe(false);
    expect(dock.previousElementSibling.style.height).toBe('');
  });

  it('leaving the page while it is pinned works', () => {
    const { unmount } = setup();
    scrollTo(-900);
    expect(() => unmount()).not.toThrow();
  });

  it('with reduced motion it is either here or there', () => {
    vi.stubGlobal('matchMedia', query => ({ matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
    setup();
    scrollTo(10);
    expect(progress()).toBe('0.000');
    scrollTo(0);
    expect(progress()).toBe('1.000');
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

  it('the start page has the words only, in the page and in the top bar', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    scrollTo(-200);
    expect(progress()).toBe('1.000');
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
  });
});

describe('the filter menu', () => {
  const menu = () => document.querySelector('.xs-menu');
  const openFilter = () => screen.getAllByRole('combobox').filter(item => item.getAttribute('aria-expanded') === 'true' && !item.closest('.xs-menu')).map(item => item.getAttribute('aria-label'));
  const key = (name, value) => fireEvent.keyDown(filter(name), { key: value });
  const find = () => document.querySelector('.xs-menu__find input');
  const pointed = () => document.getElementById(find().getAttribute('aria-activedescendant'))?.textContent;
  const labels = () => screen.getAllByRole('option').map(option => option.textContent);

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

  it('Profession, City and Price have a search box, ready to type in', () => {
    const professions = [{ slug: 'ca', label: 'Chartered Accountant' }, { slug: 'yoga', label: 'Yoga Teacher' }, { slug: 'acting', label: 'Acting Coach' }];
    setup({ facets: { ...FACETS, professions } });
    for (const name of ['City', 'Price', 'Profession']) {
      fireEvent.click(filter(name));
      expect(document.activeElement).toBe(find());
    }
    fireEvent.change(find(), { target: { value: 'ac' } }); // the start of any word
    expect(labels()).toEqual(['Chartered Accountant', 'Acting Coach']);
    fireEvent.change(find(), { target: { value: 'zz' } });
    expect(screen.queryAllByRole('option')).toEqual([]);
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
    fireEvent.keyDown(find(), { key: 'Enter' });
    expect(onFilter).not.toHaveBeenCalled();
    fireEvent.change(find(), { target: { value: 'yo' } });
    fireEvent.keyDown(find(), { key: 'Enter' });
    expect(onFilter).toHaveBeenCalledWith({ category: 'yoga', service: '' });
    expect(document.activeElement).toBe(filter('Profession')); // and back to the filter
    fireEvent.click(filter('Profession'));
    expect(find().value).toBe(''); // a fresh start each time
  });

  it('a price is found by its number, with or without the comma', () => {
    setup();
    fireEvent.click(filter('Price'));
    for (const value of ['1000', '1,000', '₹1,000']) {
      fireEvent.change(find(), { target: { value } });
      expect(labels()).toEqual(['Under ₹1,000', '₹1,000 and up']);
    }
  });

  it('Where has three options and no search box', () => {
    setup();
    fireEvent.click(filter('Where'));
    expect(find()).toBeNull();
  });

  it('works from the keyboard, without motion', () => {
    setup();
    key('Price', 'ArrowDown');
    expect(openFilter()).toEqual(['Price']);
    expect(menu().hasAttribute('data-instant')).toBe(true);
    expect(pointed()).toBe('Any price');
    const type = value => fireEvent.keyDown(find(), { key: value });
    type('ArrowDown'); type('ArrowDown');
    expect(pointed()).toBe('Under ₹1,000');
    type('ArrowUp');
    expect(pointed()).toBe('Free');
    expect(onFilter).not.toHaveBeenCalled(); // moving is not choosing
    type('Enter');
    expect(onFilter).toHaveBeenCalledWith({ price: 'free' });
    expect(openFilter()).toEqual([]);
    key('City', 'n'); // a letter on the filter starts the search
    expect(find().value).toBe('n');
    expect(pointed()).toBe('Nagpur');
    type('Escape');
    expect(openFilter()).toEqual([]);
    expect(document.activeElement).toBe(filter('City'));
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

  it('a filter is a row with its choice; it opens into its options, one row at a time', () => {
    const professions = Array.from({ length: 20 }, (_, i) => ({ slug: `p${i}`, label: `Job ${i}` }));
    setup({ facets: { ...FACETS, professions } });
    fireEvent.click(screen.getByRole('button', { name: 'Filters, 1 on' }));
    const row = name => within(screen.getByRole('group', { name }));
    const header = name => row(name).getByRole('button');
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(header('City').textContent).toBe('City Nagpur');
    expect(header('Price').textContent).toBe('Price Any price');
    fireEvent.click(header('City'));
    expect(row('City').getByRole('radio', { name: 'Nagpur' }).checked).toBe(true);
    expect(row('City').queryByRole('searchbox')).toBeNull(); // all of it fits
    fireEvent.click(header('Profession'));
    expect(row('City').queryAllByRole('radio')).toEqual([]);
    expect(row('Profession').getAllByRole('radio')).toHaveLength(21);
    fireEvent.change(row('Profession').getByRole('searchbox', { name: 'Search professions' }), { target: { value: 'job 18' } });
    expect(row('Profession').getAllByRole('radio')).toHaveLength(1);
    fireEvent.click(row('Profession').getByRole('radio', { name: 'Job 18' }), { detail: 1 });
    expect(onFilter).toHaveBeenCalledWith({ category: 'p18', service: '' });
    expect(screen.queryAllByRole('radio')).toEqual([]); // a tap chooses and closes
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

  it('the start page’s sheet has the words only', () => {
    setup({ type: null, filters: { ...FILTERS, q: '', city: '' } });
    scrollTo(-200);
    expect(compact().textContent).toBe('What do you need?');
    fireEvent.click(compact());
    expect(within(screen.getByRole('dialog', { name: 'Search' })).queryByRole('group')).toBeNull();
  });

  it('"Clear all" works on the start page, even with nothing to clear', () => {
    setup({ type: null, onFilter: undefined });
    scrollTo(-200);
    fireEvent.click(compact());
    const sheet = screen.getByRole('dialog', { name: 'Search' });
    expect(() => fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all' }))).not.toThrow();
    expect(within(sheet).getByRole('combobox', { name: /do you need|Search/ }).value).toBe('');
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
