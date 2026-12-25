// The admin plan editor must offer every limit the server enforces (audit F22):
// crm, ai_generations and insights were read by the server but not editable here.
import { fireEvent, render, screen } from '@testing-library/react';
import { vi, test, expect } from 'vitest';

vi.mock('../services/api', () => ({
  adminListPlans: vi.fn(() => Promise.resolve({ data: { plans: [], rules: { min_active_plans: 2, max_active_plans: 3 } } })),
  adminCreatePlan: vi.fn(), adminUpdatePlan: vi.fn(), adminArchivePlan: vi.fn(), adminRestorePlan: vi.fn(),
  adminClonePlan: vi.fn(), adminReorderPlans: vi.fn(), adminAssignPlan: vi.fn(), adminGetUsers: vi.fn(),
}));
vi.mock('../components/admin/GiftPro', () => ({ GiftForm: () => null, GiftsTable: () => null }));

import * as api from '../services/api';
import AdminPlans from '../pages/admin/AdminPlans';

test('the editor has inputs for crm, ai_generations and insights; unenforced keys say so', async () => {
  render(<AdminPlans />);
  fireEvent.click(await screen.findByRole('button', { name: /new plan/i }));
  expect(screen.getByLabelText('Client CRM (most-recent clients, -1 all)')).toBeTruthy();
  expect(screen.getByLabelText('AI writes per 30 days')).toBeTruthy();
  expect(screen.getByLabelText('Creator Intelligence (-1 on, 0 off)')).toBeTruthy();
  expect(screen.getByLabelText(/Calendar integrations — not enforced/)).toBeTruthy();
  expect(screen.getByText(/Display only — no code reads these\./)).toBeTruthy();
});

test('the all-in switch shows the plan\'s value and is saved with the rates', async () => {
  const rates = { appointments: 9, products: 12, courses: 12, memberships: 12, appointments_all_in: true };
  api.adminListPlans.mockResolvedValue({ data: { plans: [{ id: 'p1', name: 'Starter', slug: 'free', active: true, commission_percentage: 9, commission_rates: rates }], rules: { min_active_plans: 2, max_active_plans: 3 } } });
  api.adminUpdatePlan.mockResolvedValue({ data: {} });
  render(<AdminPlans />);
  expect(await screen.findByText(/covers the payment charge and tax/i)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^edit/i }));
  const sw = screen.getByLabelText(/appointments commission also covers the payment charge/i);
  expect(sw.checked).toBe(true);
  fireEvent.click(sw);
  fireEvent.click(screen.getByRole('button', { name: /save plan/i }));
  expect(api.adminUpdatePlan).toHaveBeenCalledWith('p1', expect.objectContaining({ commission_rates: { ...rates, appointments_all_in: false } }));
});

test('0% on appointments with the all-in switch on: says why and does not save', async () => {
  const rates = { appointments: 9, products: 12, courses: 12, memberships: 12, appointments_all_in: true };
  api.adminListPlans.mockResolvedValue({ data: { plans: [{ id: 'p1', name: 'Starter', slug: 'free', active: true, commission_percentage: 9, commission_rates: rates }], rules: { min_active_plans: 2, max_active_plans: 3 } } });
  api.adminUpdatePlan.mockClear();
  render(<AdminPlans />);
  fireEvent.click(await screen.findByRole('button', { name: /^edit/i }));
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.change(screen.getByLabelText('Appointments'), { target: { value: '0' } });
  expect(screen.getByRole('alert').textContent).toMatch(/0% commission cannot cover/i);
  expect(screen.getByRole('button', { name: /save plan/i }).disabled).toBe(true);
});
