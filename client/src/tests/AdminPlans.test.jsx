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
