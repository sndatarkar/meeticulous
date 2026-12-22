import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import MyCourses from '../pages/MyCourses';
import CustomerReviews from '../pages/CustomerReviews';
import * as api from '../services/api';

vi.mock('../services/api', () => ({
  getPurchasedProducts: vi.fn(), getPurchasedCourses: vi.fn(), getSubmittedReviews: vi.fn(),
  getReceivedReviews: vi.fn(), createReview: vi.fn(), updatePurchaseReview: vi.fn(), updateReview: vi.fn(),
}));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ on: () => true }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', role: 'customer' } }) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const feedback = { id: 'r', rating: 4, comment: 'Useful', created_at: '2026-11-01' };
const click = async name => fireEvent.click(await screen.findByRole('button', { name }));

test.each(['product', 'course'])('writes and edits a %s review from the library', async kind => {
  const load = kind === 'product' ? api.getPurchasedProducts : api.getPurchasedCourses;
  load.mockResolvedValue({ data: [{ id: 'listing', purchase_id: 'p', title: 'Design', slug: 'design', profiles: { username: 'host' } }] });
  api.createReview.mockResolvedValue({ data: feedback });
  api.updatePurchaseReview.mockResolvedValue({ data: { ...feedback, rating: 5 } });
  render(<MemoryRouter><MyCourses kind={kind} /></MemoryRouter>);
  await click('Write a review');
  await click('rate 4');
  fireEvent.change(screen.getByPlaceholderText('Optional comment'), { target: { value: 'Useful' } });
  await click('Submit review');
  expect(api.createReview).toHaveBeenCalledWith({ [kind + '_purchase_id']: 'p', direction: 'guest_to_host', rating: 4, comment: 'Useful' });
  await click('Edit review');
  expect(screen.getByDisplayValue('Useful')).toBeTruthy();
  await click('rate 5');
  await click('Update review');
  expect(api.updatePurchaseReview).toHaveBeenCalledWith(kind, 'p', { rating: 5, comment: 'Useful' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test.each(['product', 'course', 'service'])('edits a %s in My Reviews and preserves Received', async kind => {
  const target = kind === 'service' ? { booking_id: 'p', bookings: { services: { title: 'Design' } } }
    : { [kind + '_purchase_id']: 'p', [kind + 's']: { title: 'Design' } };
  api.getSubmittedReviews.mockResolvedValue({ data: { reviews: [{ ...feedback, ...target }] } });
  api.getReceivedReviews.mockResolvedValue({ data: { reviews: [], count: 0 } });
  const update = kind === 'service' ? api.updateReview : api.updatePurchaseReview;
  update.mockResolvedValue({ data: { ...feedback, comment: 'Revised' } });
  render(<MemoryRouter><CustomerReviews /></MemoryRouter>);
  expect(await screen.findByText('Design')).toBeTruthy();
  await click('Edit review');
  fireEvent.change(screen.getByDisplayValue('Useful'), { target: { value: 'Revised' } });
  await click('Update review');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText('Revised')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Received' }));
  expect(await screen.findByText('No reviews yet')).toBeTruthy();
});
