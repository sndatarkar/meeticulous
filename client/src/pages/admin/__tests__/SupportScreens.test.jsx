import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({
  adminGetDisputes: vi.fn(), adminResolveDispute: vi.fn(), adminReverseBookingPayout: vi.fn(),
  adminGetReviews: vi.fn(), adminModerateReview: vi.fn(), adminDeleteReview: vi.fn(),
  adminListFeedback: vi.fn(), adminUpdateFeedback: vi.fn(), adminHost360Get: vi.fn(), adminGetHistory: vi.fn(),
}));
vi.mock('../../../services/api', () => api);
import AdminDisputes, { disputeTotals } from '../AdminDisputes';
import { averageRating } from '../AdminReviews';
import AdminFeedback from '../AdminFeedback';
import { DetailHost } from '../../../components/admin/ui';

const d = (id, status, raised_by, b) => ({ id, status, raised_by, reason: `Reason ${id}`, bookings: b });
const sent = { id: 'b1', razorpay_transfer_id: 't', transfer_status: 'processed', vendor_amount: 500 };

describe('support screens', () => {
  it('counts one payout once, and leaves out reversed and unsent payouts', () => {
    const t = disputeTotals([
      d(1, 'open', 'guest', sent), d(2, 'open', 'razorpay', sent),
      d(3, 'open', 'guest', { ...sent, id: 'b2', transfer_status: 'reversed' }),
      d(4, 'open', 'admin', { id: 'b3', vendor_amount: 900 }), d(5, 'resolved', 'guest', { ...sent, id: 'b4' }),
    ]);
    expect(t).toEqual({ open: 4, resolved: 1, payouts: 500, payoutCount: 1, guest: 2, admin: 1, razorpay: 1 });
  });

  it('works out the average rating from the count per star', () => {
    expect(averageRating([{ stars: 5, value: 3 }, { stars: 1, value: 1 }])).toBe('4.0');
    expect(averageRating([{ stars: 5, value: 0 }])).toBe('—');
  });

  it('a list that fails to load says so and never shows "no disputes"', async () => {
    api.adminGetDisputes.mockRejectedValue(new Error('down'));
    render(<MemoryRouter><AdminDisputes /></MemoryRouter>);
    expect(await screen.findByText('Could not load the disputes.')).toBeTruthy();
    expect(screen.queryByText(/No open disputes/)).toBeNull();
  });

  it('triage saves the reply, the note and the status, then reloads', async () => {
    api.adminListFeedback.mockResolvedValue({ data: { feedback: [{ id: 'f1', status: 'new', type: 'idea', subject: 'Dark mode', body: 'Please', profiles: { name: 'Asha' } }] } });
    api.adminUpdateFeedback.mockResolvedValue({ data: {} });
    render(<MemoryRouter><AdminFeedback /><DetailHost /></MemoryRouter>);
    fireEvent.click(await screen.findByText('Dark mode'));
    fireEvent.change(screen.getByLabelText(/Reply to host/), { target: { value: 'Coming soon' } });
    fireEvent.change(screen.getByLabelText('Internal note'), { target: { value: 'Q1' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Planned', hidden: true }).at(-1));
    await waitFor(() => expect(api.adminUpdateFeedback).toHaveBeenCalledWith('f1', { status: 'planned', admin_response: 'Coming soon', admin_note: 'Q1' }));
    await waitFor(() => expect(api.adminListFeedback).toHaveBeenCalledTimes(2));
  });
});
