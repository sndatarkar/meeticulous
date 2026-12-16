import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import HostCard from '../HostCard';

const show = (over = {}) => render(<MemoryRouter><HostCard host={{
  hostName: 'Asha Rao', hostUsername: 'asha', profession: 'Yoga Teacher', city: 'Pune', url: '/asha', google: true, linkedin: false,
  serviceCount: 2, courseCount: 0, productCount: 1, membershipCount: 0, avgRating: null, reviewCount: 0, ...over,
}} /></MemoryRouter>);

test('who they are, all four counts, and the way to their page', () => {
  show();
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', '/asha');
  expect(screen.getByRole('heading', { name: 'Asha Rao' })).toBeInTheDocument();
  expect(screen.getByLabelText('Verified host')).toBeInTheDocument();
  expect(screen.getByText('Yoga Teacher, Pune')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual(['2 Services', '0 Courses', '1 Product', '0 Memberships']);
  expect(link.textContent).toContain('Visit Asha Rao’s Page');
});

test('a rating only once there are reviews, and only linked accounts', () => {
  const { unmount } = show();
  expect(screen.getByAltText('Google account linked')).toBeInTheDocument();
  expect(screen.queryByAltText('LinkedIn account linked')).toBeNull();
  expect(screen.queryByText(/review/)).toBeNull();
  unmount();
  show({ avgRating: 4, reviewCount: 1 });
  expect(screen.getByText('4.0')).toBeInTheDocument();
  expect(screen.getByText(/from 1 review$/)).toBeInTheDocument();
});

test('a count we could not read is a dash, never 0', () => {
  show({ membershipCount: null });
  expect(screen.getAllByRole('listitem')[3].textContent).toBe('– Memberships');
});
