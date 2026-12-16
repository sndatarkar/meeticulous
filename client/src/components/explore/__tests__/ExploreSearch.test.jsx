import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import ExploreSearch from '../ExploreSearch';
import { getExploreSuggestions } from '../../../services/api';

vi.mock('../../../services/api', () => ({ getExploreSuggestions: vi.fn() }));

const EMPTY = { q: '', category: '', service: '', city: '', mode: '', price: '', kind: '', page: 1 };
const FACETS = { professions: [{ slug: 'advocate', label: 'Advocate' }], cities: ['Nagpur', 'Pune'] };
const HOST = { type: 'host', title: 'Asha Rao', subtitle: 'Yoga teacher, Nagpur', url: '/asha' };
const SERVICE = { type: 'service', title: 'Yoga at home', subtitle: 'Service by Asha Rao', url: '/asha/yoga' };

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const onSearch = vi.fn();
const onFilter = vi.fn();
const setup = (props = {}) => render(
  <MemoryRouter>
    <ExploreSearch type={null} filters={EMPTY} facets={FACETS} onSearch={onSearch} onFilter={onFilter} {...props} />
    <Where />
  </MemoryRouter>,
);
const box = () => screen.getByRole('combobox', { name: /What are you looking for|^Search$/ });
const type = value => fireEvent.change(box(), { target: { value } });
const wait = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  getExploreSuggestions.mockResolvedValue({ data: { suggestions: [HOST, SERVICE] } });
});
afterEach(() => vi.useRealTimers());

describe('<ExploreSearch>', () => {
  it('shows one box on the start page and adds the four filters on results', () => {
    const { unmount } = setup();
    expect(box()).toBeTruthy();
    expect(screen.queryByLabelText('City')).toBeNull();
    unmount();
    setup({ type: 'services' });
    for (const name of ['Profession', 'City', 'Where', 'Price']) expect(screen.getByLabelText(name)).toBeTruthy();
  });

  it('each page offers only its own filters', () => {
    const labels = () => screen.getAllByRole('combobox').slice(1).map(select => select.labels[0].textContent);
    const { unmount } = setup({ type: 'products', facets: { ...FACETS, kinds: [{ value: 'pdf', label: 'PDF' }] } });
    expect(labels()).toEqual(['Profession', 'Type', 'Price']);
    expect(within(screen.getByLabelText('Type')).getAllByRole('option').map(o => o.textContent)).toEqual(['Any type', 'PDF']);
    unmount();
    const courses = setup({ type: 'courses' });
    expect(labels()).toEqual(['Profession', 'Price']);
    courses.unmount();
    setup({ type: 'hosts' });
    expect(labels()).toEqual(['Profession', 'City', 'Where']);
  });

  it('names a product type that has no listings right now', () => {
    setup({ type: 'products', facets: FACETS, filters: { ...EMPTY, kind: 'prompt_pack' } });
    expect(screen.getByLabelText('Type').selectedOptions[0].textContent).toBe('Prompt Pack');
  });

  it('asks for suggestions 250ms after typing stops, from 2 characters', async () => {
    setup();
    type('y'); await wait(400);
    expect(getExploreSuggestions).not.toHaveBeenCalled();
    type('yo'); await wait(200);
    type('yog'); await wait(249);
    expect(getExploreSuggestions).not.toHaveBeenCalled();
    await wait(1);
    expect(getExploreSuggestions).toHaveBeenCalledTimes(1);
    expect(getExploreSuggestions).toHaveBeenCalledWith('yog', expect.anything());
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('Enter runs the search with the typed words', async () => {
    setup();
    type(' yoga '); await wait(250);
    fireEvent.submit(box().closest('form'));
    expect(onSearch).toHaveBeenCalledWith('yoga');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('arrow keys then Enter open the chosen suggestion, not the search', async () => {
    setup();
    type('yoga'); await wait(250);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    const active = screen.getByRole('option', { selected: true });
    expect(active.textContent).toContain('Asha Rao');
    expect(box().getAttribute('aria-activedescendant')).toBe(active.id);
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/asha');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('clicking the first row searches, clicking a suggestion opens it', async () => {
    setup();
    type('yoga'); await wait(250);
    fireEvent.click(screen.getByRole('option', { name: /Search “yoga”/ }));
    expect(onSearch).toHaveBeenCalledWith('yoga');
    type('yoga '); await wait(250);
    fireEvent.click(screen.getByRole('option', { name: /Yoga at home/ }));
    expect(screen.getByTestId('where').textContent).toBe('/asha/yoga');
  });

  it('Escape closes suggestions and keeps the text', async () => {
    setup();
    type('yoga'); await wait(250);
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(box().value).toBe('yoga');
  });

  it('leaving the box closes suggestions', async () => {
    setup();
    type('yoga'); await wait(250);
    fireEvent.blur(box());
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('an older reply never replaces a newer one', async () => {
    let first;
    getExploreSuggestions
      .mockImplementationOnce(() => new Promise(resolve => { first = resolve; }))
      .mockResolvedValueOnce({ data: { suggestions: [SERVICE] } });
    setup();
    type('yo'); await wait(250);
    type('yoga'); await wait(250);
    await act(async () => first({ data: { suggestions: [HOST] } }));
    expect(screen.getByRole('option', { name: /Yoga at home/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Asha Rao, / })).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('a reply after Enter does not reopen the list', async () => {
    let reply;
    getExploreSuggestions.mockImplementationOnce(() => new Promise(resolve => { reply = resolve; }));
    setup();
    type('yoga'); await wait(250);
    fireEvent.submit(box().closest('form'));
    await act(async () => reply({ data: { suggestions: [HOST] } }));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('Enter before the pause ends cancels the waiting request', async () => {
    setup();
    type('yoga'); await wait(100);
    fireEvent.submit(box().closest('form'));
    await wait(500);
    expect(getExploreSuggestions).not.toHaveBeenCalled();
  });

  it('a failed suggestion request still lets the guest search', async () => {
    getExploreSuggestions.mockRejectedValue(new Error('offline'));
    setup();
    type('yoga'); await wait(250);
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.submit(box().closest('form'));
    expect(onSearch).toHaveBeenCalledWith('yoga');
  });

  it('choosing a filter reports it at once', () => {
    setup({ type: 'services' });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Pune' } });
    expect(onFilter).toHaveBeenLastCalledWith({ city: 'Pune' });
    fireEvent.change(screen.getByLabelText('Profession'), { target: { value: 'advocate' } });
    expect(onFilter).toHaveBeenLastCalledWith({ category: 'advocate', service: '' });
  });

  it('shows a city that is not in the list, and matches case-insensitively when it is', () => {
    const { unmount } = setup({ type: 'services', filters: { ...EMPTY, city: 'Delhi' } });
    const city = screen.getByLabelText('City');
    expect(within(city).getByRole('option', { name: 'Delhi' }).selected).toBe(true);
    unmount();
    setup({ type: 'services', filters: { ...EMPTY, city: 'nagpur' } });
    expect(screen.getByLabelText('City').selectedOptions[0].textContent).toBe('Nagpur');
    expect(within(screen.getByLabelText('City')).getAllByRole('option')).toHaveLength(3);
  });

  it('one character shows a message instead of searching', () => {
    setup();
    type('a');
    fireEvent.submit(box().closest('form'));
    expect(screen.getByRole('alert').textContent).toBe('Enter at least 2 characters to search.');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('an empty box does nothing on the start page and clears the words on results', () => {
    const { unmount } = setup();
    fireEvent.submit(box().closest('form'));
    expect(onSearch).not.toHaveBeenCalled();
    unmount();
    setup({ type: 'services', filters: { ...EMPTY, q: 'yoga' } });
    expect(box().value).toBe('yoga');
    type('');
    fireEvent.submit(box().closest('form'));
    expect(onSearch).toHaveBeenCalledWith('');
  });
});
