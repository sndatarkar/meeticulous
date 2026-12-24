import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
vi.mock('../services/api', () => ({
  getAvailableSlots: vi.fn(), rescheduleBooking: vi.fn(), createRescheduleFeeOrder: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ on: () => true }) }));
import { getAvailableSlots, rescheduleBooking, createRescheduleFeeOrder } from '../services/api';
import toast from 'react-hot-toast';
import RescheduleModal from '../components/booking/RescheduleModal';

const slot = '2099-01-02T06:00:00.000Z';
const slotLabel = new Date(slot).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

const booking = { id: 'b1', host_id: 'h1', service_id: 's1', scheduled_at: '2099-01-01T05:00:00.000Z',
  reschedule_count: 0, services: { id: 's1', duration: 30 },
  'profiles!bookings_host_id_fkey': { reschedule_fee: 0 } };

beforeEach(() => vi.clearAllMocks());

test('free path: pick slot → calls rescheduleBooking', async () => {
  getAvailableSlots.mockResolvedValue({ data: { slots: [slot] } });
  rescheduleBooking.mockResolvedValue({ data: {} });
  const onDone = vi.fn();
  render(<RescheduleModal open booking={booking} onClose={() => {}} onDone={onDone} />);
  fireEvent.change(screen.getByTestId('resched-date'), { target: { value: '2099-01-02' } });
  await waitFor(() => screen.getByRole('button', { name: slotLabel }));
  fireEvent.click(screen.getByRole('button', { name: slotLabel }));
  fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
  await waitFor(() => expect(rescheduleBooking).toHaveBeenCalledWith('b1', { scheduled_at: slot }));
  expect(onDone).toHaveBeenCalled();
});

// The ₹10 fee from the second move on: never charged twice, never lost to a clash.
describe('fee path', () => {
  const slot2 = '2099-01-02T08:00:00.000Z';
  const label = (s) => new Date(s).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const feeBooking = { ...booking, reschedule_count: 1, 'profiles!bookings_host_id_fkey': { reschedule_fee: 10 } };
  const refs = { fee_order_id: 'o1', fee_payment_id: 'p1', fee_signature: 's1' };
  const clash = { response: { status: 409, data: { message: 'That time slot is already taken.' } } };
  let checkouts;

  beforeEach(() => {
    checkouts = 0;
    window.Razorpay = function Razorpay(opts) {
      this.open = () => { checkouts += 1; opts.handler({ razorpay_payment_id: 'p1', razorpay_signature: 's1' }); };
    };
    createRescheduleFeeOrder.mockResolvedValue({ data: { razorpay_order_id: 'o1', amount: 1000, currency: 'INR', key: 'k' } });
    getAvailableSlots.mockResolvedValue({ data: { slots: [slot, slot2] } });
  });
  const open = async () => {
    const onDone = vi.fn();
    render(<RescheduleModal open booking={feeBooking} onClose={() => {}} onDone={onDone} />);
    fireEvent.change(screen.getByTestId('resched-date'), { target: { value: '2099-01-02' } });
    await pick(slot);
    return onDone;
  };
  const pick = async (s) => fireEvent.click(await screen.findByRole('button', { name: label(s) }));

  test('sends the chosen time with the fee order, so a taken slot is caught before paying', async () => {
    createRescheduleFeeOrder.mockRejectedValue(clash);
    await open();
    fireEvent.click(screen.getByRole('button', { name: /Pay ₹10/ }));
    await waitFor(() => expect(createRescheduleFeeOrder).toHaveBeenCalledWith('b1', slot));
    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledTimes(2));
    expect(checkouts).toBe(0);
    expect(rescheduleBooking).not.toHaveBeenCalled();
  });

  test('a clash after paying reuses the same payment for the next time', async () => {
    rescheduleBooking.mockRejectedValueOnce(clash).mockResolvedValueOnce({ data: {} });
    const onDone = await open();
    fireEvent.click(screen.getByRole('button', { name: /Pay ₹10/ }));
    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/₹10 is already paid/)).toBeTruthy();
    await pick(slot2);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reschedule' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(slot2));
    expect(rescheduleBooking).toHaveBeenLastCalledWith('b1', { scheduled_at: slot2, ...refs });
    expect(checkouts).toBe(1);
  });

  test('skips checkout when the server finds an earlier unused payment', async () => {
    createRescheduleFeeOrder.mockResolvedValue({ data: { already_paid: true, fee: 10 } });
    rescheduleBooking.mockResolvedValue({ data: {} });
    const onDone = await open();
    fireEvent.click(screen.getByRole('button', { name: /Pay ₹10/ }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(checkouts).toBe(0);
  });

  test('a retry after a dropped connection that already moved the session says so, and never charges again', async () => {
    rescheduleBooking.mockRejectedValueOnce(new Error('Network Error'))
      .mockRejectedValueOnce({ response: { status: 409, data: { code: 'FEE_PAYMENT_USED', message: 'used' } } });
    await open();
    fireEvent.click(screen.getByRole('button', { name: /Pay ₹10/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm reschedule' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/may already be saved/)));
    expect(checkouts).toBe(1);
  });
});
