// Audit B / F9 (founder ruling 2026-12-18): testimonials are unlimited on every
// plan, as /pricing says. A Starter host with 3 quotes can still add a fourth.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/api', () => ({
  getMyTestimonials: vi.fn(async () => ({ data: [1, 2, 3].map((i) => ({ id: `t${i}`, quote: `Quote ${i}`, author_name: `A${i}` })) })),
  getReceivedReviews: vi.fn(async () => ({ data: { reviews: [], count: 0, avg: 0 } })),
  createTestimonial: vi.fn(), updateTestimonial: vi.fn(), deleteTestimonial: vi.fn(),
  getFeatureFlags: vi.fn(async () => ({ data: {} })),
}));

import GrowReviews from '../pages/grow/GrowReviews';

test('Starter with 3 quotes still sees "Add a quote" and no Starter cap', async () => {
  render(<MemoryRouter><GrowReviews /></MemoryRouter>);
  expect(await screen.findByText('Quote 3')).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /add a quote/i }).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Starter shows/)).toBeNull();
  expect(screen.queryByText(/on Starter/)).toBeNull();
});
