import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../../../services/api', () => ({
  adminGetSearchListings: vi.fn(), adminGetSearchListing: vi.fn(), adminTrySearch: vi.fn(),
  adminHideFromSearch: vi.fn(), adminCreateSearchPin: vi.fn(),
  adminGetSearchPins: vi.fn(), adminDeleteSearchPin: vi.fn(),
  adminGetSearchHidden: vi.fn(), adminUnhideFromSearch: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import * as api from '../../../services/api';
import SearchListings from '../search/SearchListings';
import SearchListingDetail from '../search/SearchListingDetail';
import SearchTry from '../search/SearchTry';
import { SearchPins, SearchHidden } from '../search/SearchControls';

const host = { id: 'h1', name: 'Asha', username: 'asha' };
const listing = (id, title, over = {}) =>
  ({ id, title, host, score: 26, place: 1, state: 'live', blocked: null, hidden: null, pins: [], url: `/asha/${id}`, ...over });
const LISTINGS = [
  listing('a', 'Resume review', { pins: [{ id: 'p1', query: 'resume', position: 1 }] }),
  listing('b', 'Payment test', { place: 2 }),
  listing('c', 'Old item', { place: null, state: 'hidden', hidden: { item_type: 'service', reason: 'Team test' } }),
  listing('d', 'New host item', { place: null, state: 'blocked', blocked: 'Host is not verified' }),
];
const signIn = (permissions) => localStorage.setItem('bas_admin', JSON.stringify({ type: 'admin', token: 't', permissions }));
const show = (el) => render(<MemoryRouter>{el}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  signIn(['search.view', 'search.manage']);
  api.adminGetSearchListings.mockResolvedValue({ data: { listings: LISTINGS } });
});
afterEach(() => localStorage.clear());

test('listings show state and filter by it', async () => {
  show(<SearchListings />);
  expect(await screen.findByText('Payment test')).toBeInTheDocument();
  expect(screen.getByText('Host is not verified')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Hidden\s?1/ }));
  expect(screen.getByText('Old item')).toBeInTheDocument();
  expect(screen.queryByText('Payment test')).toBeNull();
});

test('hiding sends the reason, and can cover the whole host', async () => {
  api.adminHideFromSearch.mockResolvedValue({});
  show(<SearchListings />);
  fireEvent.click(await screen.findByRole('button', { name: 'Hide Payment test' }));
  fireEvent.change(screen.getByLabelText('What to hide'), { target: { value: 'host' } });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: ' Team test ' } });
  fireEvent.submit(screen.getByLabelText('Reason').closest('form'));
  await waitFor(() => expect(api.adminHideFromSearch).toHaveBeenCalledWith({ item_type: 'host', item_id: 'h1', reason: 'Team test' }));
  await waitFor(() => expect(api.adminGetSearchListings).toHaveBeenCalledTimes(2)); // list refreshed
});

test('a failed pin keeps the dialog and what was typed', async () => {
  api.adminCreateSearchPin.mockRejectedValue({ response: { status: 409, data: { message: 'taken' } } });
  show(<SearchListings />);
  fireEvent.click(await screen.findByRole('button', { name: 'Pin Payment test' }));
  fireEvent.change(screen.getByLabelText(/For which search/), { target: { value: 'resume' } });
  fireEvent.submit(screen.getByLabelText(/For which search/).closest('form'));
  await waitFor(() => expect(api.adminCreateSearchPin).toHaveBeenCalledWith({ service_id: 'b', query: 'resume', position: 1, days: 30 }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Pin listing', hidden: true })).toBeEnabled());
  expect(screen.getByLabelText(/For which search/).value).toBe('resume');
});

test('our own listings can be hidden but not pinned', async () => {
  api.adminGetSearchListings.mockResolvedValue({ data: { listings: [listing('t', 'Our demo', { team: true })] } });
  show(<SearchListings />);
  expect(await screen.findByRole('button', { name: 'Hide Our demo' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Pin Our demo' })).toBeNull();
  expect(screen.getByText(/our team/)).toBeInTheDocument();
});

test('view-only admins see no hide or pin buttons', async () => {
  signIn(['search.view']);
  show(<SearchListings />);
  await screen.findByText('Payment test');
  expect(screen.queryByRole('button', { name: /Hide Payment test|Pin Payment test/ })).toBeNull();
});

test('a failed load offers a retry', async () => {
  api.adminGetSearchListings.mockRejectedValueOnce(new Error('down'));
  show(<SearchListings />);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Payment test')).toBeInTheDocument();
});

test('detail explains the score and lists the history', async () => {
  api.adminGetSearchListing.mockResolvedValue({ data: {
    listing: LISTINGS[1],
    trust: { points: 12.5, max: 25, live: false, items: [{ label: 'Guest reviews', points: 3.6, max: 6 }] },
    score: {
      quality: 30, effective: 18, computed_at: '2026-12-16T00:00:00Z', penalties: [{ label: 'Host inactive for 45 days', factor: 0.6 }],
      groups: [{ label: 'Bookings', points: 10, max: 25, items: [
        { label: 'Bookings in 30 days', points: 10, max: 10, tracked: true },
        { label: 'Views that became bookings', points: 0, max: 8, tracked: false },
      ] }],
    },
    history: [{ id: 'l1', action: 'search.hide', admin_email: 'ops@example.com', after: { reason: 'Team test' }, created_at: '2026-12-16T00:00:00Z' }],
  } });
  render(
    <MemoryRouter initialEntries={['/admin/search/listings/service/b']}>
      <Routes><Route path="/admin/search/listings/service/:id" element={<SearchListingDetail />} /></Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText(/30 of 100 points, × 0.6 \(host inactive for 45 days\) = 18.0/)).toBeInTheDocument();
  expect(api.adminGetSearchListing).toHaveBeenCalledWith('b');
  expect(screen.getByText('Not measured')).toBeInTheDocument();
  expect(screen.getByText(/12.5 of 25 points. The new ranking is off/)).toBeInTheDocument();
  expect(screen.getByText('Hidden from search: Team test')).toBeInTheDocument();
});

test('try a search explains each place', async () => {
  api.adminTrySearch.mockResolvedValue({ data: { ranker: 'old', live: 'old', corrected: 'trainer', match: 'partial', total: 2, results: [
    { place: 1, id: 'a', title: 'Resume review', hostName: 'Asha', hits: [], matchStrength: 0, score: 26, total: 0, pinned: true },
    { place: 2, otherPlace: 5, id: 'b', title: 'Payment test', hostName: 'Asha', hits: [{ word: 'trainer', field: 'labels' }], matchStrength: 1.3, score: 26, total: 33.8, pinned: false },
  ] } });
  show(<SearchTry />);
  fireEvent.change(screen.getByLabelText('Search words'), { target: { value: 'trainer' } });
  fireEvent.submit(screen.getByLabelText('Search words').closest('form'));
  expect(await screen.findByText('“trainer” in category')).toBeInTheDocument();
  expect(screen.getByText('1.30 × 26.0 = 33.8')).toBeInTheDocument();
  expect(screen.getByText(/No listing matched every word/)).toBeInTheDocument();
  expect(api.adminTrySearch).toHaveBeenCalledWith({ q: 'trainer', city: '', mode: '', price: '' });
  expect(screen.getByText('(3 up here)')).toBeInTheDocument();
  expect(screen.getByText(/Searched for “trainer”/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Old ranking (live now)' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'New ranking' }));
  await waitFor(() => expect(api.adminTrySearch).toHaveBeenLastCalledWith({ q: 'trainer', city: '', mode: '', price: '', ranker: 'new' }));
});

test('pins and hidden items can be undone after a confirm', async () => {
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
  api.adminGetSearchPins.mockResolvedValue({ data: { pins: [{ id: 'p1', service_id: 'a', title: 'Resume review', query: '', position: 2, ends_at: '2027-01-10T00:00:00Z', created_by_email: 'o@example.com' }] } });
  api.adminGetSearchHidden.mockResolvedValue({ data: { hidden: [{ id: 'x1', item_type: 'host', item_id: 'h1', name: 'Asha', reason: 'Duplicate', created_at: '2026-12-16T00:00:00Z' }] } });
  api.adminDeleteSearchPin.mockResolvedValue({});
  api.adminUnhideFromSearch.mockResolvedValue({});
  const pins = show(<SearchPins />);
  expect(await within(pins.container).findByText('Place 2 when browsing')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove pin' }));
  await waitFor(() => expect(api.adminDeleteSearchPin).toHaveBeenCalledWith('p1'));
  pins.unmount();
  show(<SearchHidden />);
  fireEvent.click(await screen.findByRole('button', { name: 'Unhide' }));
  await waitFor(() => expect(api.adminUnhideFromSearch).toHaveBeenCalledWith('x1'));
  ask.mockRestore();
});
