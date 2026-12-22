import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import ListingReviews from '../components/ListingReviews';

test('shows only the reviews provided for this listing and links to the profile reviews', () => {
  const reviews = [
    { id: '1', rating: 4, created_at: '2026-01-01', comment: 'Earlier' },
    { id: '2', rating: 5, created_at: '2026-02-01', comment: 'Latest' },
  ];
  const { rerender } = render(<ListingReviews username="host" reviews={reviews} />, { wrapper: MemoryRouter });
  const first = () => screen.getAllByRole('button', { name: /Anonymous/ })[0].textContent;
  expect(first()).toContain('Latest');
  expect(screen.getByText('4.5')).toBeTruthy();
  expect(screen.queryByText('Recent activity')).toBeNull();
  expect(screen.getByRole('link', { name: /View all/ }).getAttribute('href')).toBe('/host/review');
  expect(screen.getByText('All 2 reviews')).toBeTruthy();
  expect(reviews[0].id).toBe('1');
  rerender(<ListingReviews />);
  expect(screen.getByText('No reviews yet.')).toBeTruthy();
});
