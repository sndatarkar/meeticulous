import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { getProfileReviewPage } from '../services/api';
import ProfileReviews from '../pages/ProfileReviews';

vi.mock('../services/api', () => ({ getProfileReviewPage: vi.fn(), getHostProfile: async () => ({ data: { host: { name: 'Host' } } }) }));

test('loads every page of public reviews and filters by listing type', async () => {
  const review = kind => ({ id: kind, kind, comment: kind + ' feedback', rating: 5, created_at: '2026-01-01' });
  getProfileReviewPage.mockResolvedValueOnce({ data: { name: 'Host', reviews: [review('Service')], hasMore: true } })
    .mockResolvedValueOnce({ data: { reviews: [review('Product'), review('Course')], hasMore: false } });
  render(<MemoryRouter initialEntries={['/example/review']}>
    <Routes><Route path="/:profileSlug/review" element={<ProfileReviews />} /></Routes>
  </MemoryRouter>);
  await screen.findByText('Course feedback');
  expect(getProfileReviewPage).toHaveBeenLastCalledWith('example', 1);
  for (const type of ['Service', 'Product', 'Course']) {
    fireEvent.click(screen.getByRole('button', { name: type }));
    expect(screen.getAllByText(/feedback$/)).toHaveLength(1);
    expect(screen.getByText(type + ' feedback')).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(screen.getAllByText(/feedback$/)).toHaveLength(3);
});

test('names the host only once they have loaded', async () => {
  getProfileReviewPage.mockResolvedValueOnce({ data: { reviews: [], hasMore: false } });
  const { container } = render(<MemoryRouter initialEntries={['/example/review']}>
    <Routes><Route path="/:profileSlug/review" element={<ProfileReviews />} /></Routes>
  </MemoryRouter>);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Reviews');
  expect(container.textContent).not.toContain('example');
  expect(await screen.findByRole('heading', { level: 1, name: 'Reviews for Host' })).toBeTruthy();
});

test('combines rating and type filters, expands matches and restores the preview', async () => {
  const reviews = Array.from({ length: 9 }, (_, i) => ({
    id: i, kind: i === 8 ? 'Product' : 'Service', rating: i === 7 ? 4 : 5,
    comment: 'Review ' + i, created_at: '2026-01-01',
  }));
  getProfileReviewPage.mockResolvedValueOnce({ data: { reviews } });
  render(<MemoryRouter initialEntries={['/example/review']}>
    <Routes><Route path="/:profileSlug/review" element={<ProfileReviews />} /></Routes>
  </MemoryRouter>);
  await screen.findByText('Review 0');
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  click('Service');
  click('5 stars, 7 reviews');
  expect(screen.getAllByText(/^Review [0-9]/)).toHaveLength(6);
  click('Show all');
  expect(screen.getAllByText(/^Review [0-9]/)).toHaveLength(7);
  click('Hide');
  expect(screen.getAllByText(/^Review [0-9]/)).toHaveLength(6);
  click('4 stars, 1 review');
  expect(screen.getByText('Review 7')).toBeTruthy();
  expect(screen.queryByText('Review 0')).toBeNull();
});
