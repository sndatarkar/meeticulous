import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/api', () => ({ logExploreClick: vi.fn() }));
import ServiceCard from '../components/guest/FindServiceCard';

const base = {
  id: 'svc1', slug: 'wedding', title: 'Offline Meeting',
  description: 'A full day of coverage.',
  price: 499, currency: 'INR', coverImage: 'c.jpg',
  hostName: 'Shubham Datarkar', hostUsername: 'shubham', hostAvatar: 'a.jpg',
  avgRating: 4.5, reviewCount: 28, area: 'Nagpur', meetingMode: 'offline',
  url: '/shubham/wedding', badges: {},
};

const renderCard = (over = {}) =>
  render(
    <MemoryRouter>
      <ServiceCard service={{ ...base, ...over }} rank={1} />
    </MemoryRouter>
  );

test('renders title, host, price and links to the service', () => {
  renderCard();
  expect(screen.getByRole('heading').textContent).toBe('Offline Meeting');
  expect(screen.getByText('Shubham Datarkar')).toBeInTheDocument();
  expect(screen.getByText('499').parentElement.textContent).toBe('₹499');
  expect(screen.getByRole('img', { name: 'Verified host' })).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', '/shubham/wedding');
});

test('rating line is hidden when there are no reviews', () => {
  renderCard({ reviewCount: 0, avgRating: null });
  expect(screen.queryByText(/review/i)).toBeNull();
  expect(screen.queryByText('4.5')).toBeNull();
});

test('description block is omitted when the host wrote none', () => {
  renderCard({ description: '' });
  expect(screen.queryByText('A full day of coverage.')).toBeNull();
});

test('free services display Free', () => {
  renderCard({ price: 0 });
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByText('Free')).toBeInTheDocument();
  expect(screen.queryByText(/starts at/i)).toBeNull();
  expect(screen.queryByText(/per session/i)).toBeNull();
});

test('hides location and in-person pills', () => {
  renderCard({ meetingMode: 'offline' });
  expect(screen.queryByText('In-person')).toBeNull();
  expect(screen.queryByText('Nagpur')).toBeNull();
});

test('hides online, availability and new pills', () => {
  renderCard({ meetingMode: 'online', badges: { isNew: true, availableThisWeek: true } });
  expect(screen.queryByText('Online')).toBeNull();
  expect(screen.queryByText('Available this week')).toBeNull();
  expect(screen.queryByText('New')).toBeNull();
});


test('uses the branded cover when the service image cannot load', () => {
  renderCard();
  fireEvent.error(screen.getByRole('img', { name: 'Offline Meeting' }));
  expect(screen.queryByRole('img', { name: 'Offline Meeting' })).toBeNull();
  expect(screen.getByText('Meeticulous')).toBeInTheDocument();
});

test('price uses Indian comma grouping', () => {
  renderCard({ price: 149999 });
  expect(screen.getByText('1,49,999').parentElement.textContent).toBe('₹1,49,999');
});

test('under the name: the host’s profession, never the service category', () => {
  renderCard({ category: '11-mentorship', profession: 'Career Coach' });
  expect(screen.getByText('Career Coach')).toBeInTheDocument();
  expect(screen.queryByText(/mentorship/)).toBeNull();
});

test('no profession yet: nothing stands in for it', () => {
  renderCard({ category: '11-mentorship' });
  expect(screen.queryByText(/mentorship/)).toBeNull();
});

test('a team pick says so, and other cards do not', () => {
  const { unmount } = renderCard({ teamPick: true });
  expect(screen.getByText('Team pick')).toBeInTheDocument();
  unmount();
  renderCard();
  expect(screen.queryByText('Team pick')).toBeNull();
});
