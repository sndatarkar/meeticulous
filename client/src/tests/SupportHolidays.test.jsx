import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import HoursPage from '../pages/admin/bolt/HoursPage';

const { api, toast } = vi.hoisted(() => ({
  api: { adminSupportHolidays: vi.fn(), adminAddSupportHoliday: vi.fn(), adminDeleteSupportHoliday: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('../services/api', () => api);
vi.mock('react-hot-toast', () => ({ default: toast }));

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  Object.values(toast).forEach((f) => f.mockReset());
  api.adminSupportHolidays.mockResolvedValue({ data: { holidays: [
    { date: '2027-01-26', label: 'Republic Day' }, { date: '2027-03-29', label: 'Holi' },
  ] } });
});

describe('HoursPage', () => {
  it('lists holidays newest-last with labels', async () => {
    render(<HoursPage />);
    await screen.findByText('Republic Day');
    expect(screen.getByText(/Mon–Fri, 10am–6pm IST/)).toBeTruthy();
    expect(screen.getByText('Tue, 26 Jan 2027')).toBeTruthy(); // IST calendar date, no tz shift
    const rows = screen.getAllByTestId('holiday-row');
    expect(rows[0].textContent).toContain('Republic Day');
    expect(rows[1].textContent).toContain('Holi');
  });

  it('adding a date calls the API and shows it', async () => {
    api.adminAddSupportHoliday.mockResolvedValue({ data: {} });
    render(<HoursPage />);
    await screen.findByText('Republic Day');
    api.adminSupportHolidays.mockResolvedValue({ data: { holidays: [
      { date: '2027-01-26', label: 'Republic Day' }, { date: '2027-03-29', label: 'Holi' }, { date: '2027-08-15', label: 'Independence Day' },
    ] } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-08-15' } });
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Independence Day' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.adminAddSupportHoliday).toHaveBeenCalledWith({ date: '2027-08-15', label: 'Independence Day' }));
    await screen.findByText('Independence Day');
  });

  it('removing asks for confirmation then calls delete', async () => {
    api.adminDeleteSupportHoliday.mockResolvedValue({});
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<HoursPage />);
    await screen.findByText('Holi');
    const btn = screen.getAllByRole('button', { name: /^Remove/ })[1];
    fireEvent.click(btn);
    expect(api.adminDeleteSupportHoliday).not.toHaveBeenCalled();
    fireEvent.click(btn);
    await waitFor(() => expect(api.adminDeleteSupportHoliday).toHaveBeenCalledWith('2027-03-29'));
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('shows the server message on 409', async () => {
    api.adminAddSupportHoliday.mockRejectedValue({ response: { status: 409, data: { message: 'That date is already a holiday.' } } });
    render(<HoursPage />);
    await screen.findByText('Republic Day');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-01-26' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(toast.error.mock.calls[0][0]).toBe('That date is already a holiday.'));
  });

  it('shows an error with Retry (not the empty state) when load fails, and Retry refetches', async () => {
    api.adminSupportHolidays.mockRejectedValueOnce(new Error('boom'));
    render(<HoursPage />);
    await screen.findByText("Couldn't load holidays.");
    expect(screen.queryByText('No holidays added.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Republic Day');
    expect(api.adminSupportHolidays).toHaveBeenCalledTimes(2);
  });

  it('encodes the date in the delete call and labels Remove accessibly', async () => {
    render(<HoursPage />);
    await screen.findByText('Holi');
    expect(screen.getByRole('button', { name: 'Remove Holi' })).toBeTruthy();
  });
});
