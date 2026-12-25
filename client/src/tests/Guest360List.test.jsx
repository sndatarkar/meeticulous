import { render, screen, fireEvent } from '@testing-library/react';
import { vi, test, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Guest360List from '../pages/admin/Guest360List';
import { adminGuest360List } from '../services/api';

const guest = (key, over) => ({ key, name: key, phone: null, email: `${key}@example.com`, bookings: 1, cancelled: 0, no_show: 0, spent: 100, last_booking_at: null, has_account: false, ...over });
const guests = [guest('Asha', { has_account: true, bookings: 3 }), guest('Bharat')];
vi.mock('../services/api', () => ({ adminGuest360List: vi.fn(), adminGuest360Get: vi.fn() }));

const renderList = () => render(<MemoryRouter><Guest360List /></MemoryRouter>);

test('cards counted from one page say so, and the total covers everyone', async () => {
  adminGuest360List.mockResolvedValue({ data: { guests, total: 45 } });
  renderList();
  expect(await screen.findByText('1 of the 2 guests on this page')).toBeInTheDocument();
  expect(screen.getByText('50%')).toBeInTheDocument();
  expect(screen.getByText('₹200')).toBeInTheDocument();
  expect(screen.getByText('45 guests who have booked')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Guest' }));
  expect(screen.queryByText('Asha')).toBeNull();
  expect(screen.getByText('Bharat')).toBeInTheDocument();
});

test('a failed load shows a message and dashes, never zero', async () => {
  adminGuest360List.mockRejectedValue(new Error('down'));
  renderList();
  expect((await screen.findByRole('alert')).textContent).toContain('The guests did not load.');
  expect(screen.getAllByText('—')).toHaveLength(4);
});
