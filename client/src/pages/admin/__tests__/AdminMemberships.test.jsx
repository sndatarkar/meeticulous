import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
vi.mock('../../../services/api', () => ({ adminGetMemberships: vi.fn() }));
import { adminGetMemberships } from '../../../services/api';
import AdminMemberships from '../AdminMemberships';

const tier = (id, extra = {}) => ({
  id, name: `Tier ${id}`, type: 'paid', status: 'live', position: 0, price_inr: 199,
  price_inr_yearly: null, pass_colourway: null, max_members: null, members: 0, past_members: 0, ...extra,
});
const programs = [
  {
    id: 'p1', name: 'Inner Circle', status: 'live', pass_family: 'stamp', members: 62,
    host: { id: 'h1', name: 'Sample Host', username: 'sample', avatar_url: null },
    tiers: [
      tier('a', { pass_colourway: 'cobalt', max_members: 50, members: 50 }),
      tier('b', { position: 1, members: 12, past_members: 3 }),
      tier('c', { position: 2, status: 'draft', members: 1 }),
      tier('d', { position: 3, status: 'archived' }),
    ],
  },
  { id: 'p2', name: 'Empty Club', status: 'draft', pass_family: null, members: 0, host: null, tiers: [] },
];

const show = () => render(<MemoryRouter><AdminMemberships /></MemoryRouter>);
const loaded = async () => { adminGetMemberships.mockResolvedValue({ data: { programs } }); const r = show(); await screen.findByText('Inner Circle'); return r; };

beforeEach(() => vi.clearAllMocks());

test('a program shows its host, status, member count and one pass per tier', async () => {
  const { container } = await loaded();
  expect(screen.getByRole('link', { name: 'Sample Host' })).toHaveAttribute('href', '/admin/host360/h1');
  expect(screen.getByText('62 members')).toBeInTheDocument();
  expect([...container.querySelectorAll('[data-pass]')].map((el) => el.dataset.pass))
    .toEqual(['stamp-cobalt', 'stamp-mustard', 'stamp-cobalt', 'stamp-vip']);
});

test('seats, member counts and tier status are labelled', async () => {
  await loaded();
  expect(screen.getByText('50 of 50 seats')).toBeInTheDocument();
  expect(screen.getByText('12 members')).toBeInTheDocument();
  expect(screen.getByText('3 past')).toBeInTheDocument();
  expect(screen.getByText('1 member')).toBeInTheDocument();
  expect(screen.getAllByText('Draft').length).toBe(2); // the tier and the second program
  expect(screen.getByText('Archived')).toBeInTheDocument();
});

test('a program with no tiers and no host profile still renders', async () => {
  await loaded();
  expect(screen.getByText('Empty Club')).toBeInTheDocument();
  expect(screen.getByText('Unknown host')).toBeInTheDocument();
  expect(screen.getByText('No tiers yet.')).toBeInTheDocument();
});

test('is view only: no buttons at all', async () => {
  await loaded();
  expect(screen.queryAllByRole('button')).toEqual([]);
});

test('search filters by host or program name', async () => {
  await loaded();
  const box = screen.getByRole('searchbox', { name: 'Search by host or membership' });
  fireEvent.change(box, { target: { value: 'sample' } });
  expect(screen.queryByText('Empty Club')).not.toBeInTheDocument();
  expect(screen.getByText('Inner Circle')).toBeInTheDocument();
  fireEvent.change(box, { target: { value: 'empty' } });
  expect(screen.getByText('Empty Club')).toBeInTheDocument();
  expect(screen.queryByText('Inner Circle')).not.toBeInTheDocument();
  fireEvent.change(box, { target: { value: 'nobody' } });
  expect(screen.getByText('No membership matches that search.')).toBeInTheDocument();
});

test('says it is loading', () => {
  adminGetMemberships.mockReturnValue(new Promise(() => {}));
  show();
  expect(screen.getByRole('status').textContent).toContain('Loading');
});

test('says when there are none', async () => {
  adminGetMemberships.mockResolvedValue({ data: { programs: [] } });
  show();
  expect(await screen.findByText('No host has set up a membership yet.')).toBeInTheDocument();
});

test('a failed load can be retried', async () => {
  adminGetMemberships.mockRejectedValueOnce(new Error('nope')).mockResolvedValue({ data: { programs } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByText('Inner Circle')).toBeInTheDocument());
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
