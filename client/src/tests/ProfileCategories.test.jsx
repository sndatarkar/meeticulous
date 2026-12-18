import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

// CategoriesSection renders an <Upgrade> Link, so it needs a router context.
const renderIn = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

vi.mock('../services/api', () => ({
  getCategories: vi.fn(),
  hostGetCategories: vi.fn(),
  hostUpdateCategories: vi.fn(),
}));

import { getCategories, hostGetCategories, hostUpdateCategories } from '../services/api';
import CategoriesSection from '../components/dashboard/CategoriesSection';

const ACTIVE = [
  { slug: 'life-coach', label: 'Life Coach', group_label: 'Coaching & Consulting' },
  { slug: 'business-coach', label: 'Business Coach', group_label: 'Coaching & Consulting' },
  { slug: 'ai-engineer', label: 'AI Engineer', group_label: 'Technology & Product' },
];

beforeEach(() => {
  vi.clearAllMocks();
  getCategories.mockResolvedValue({ data: ACTIVE });
  hostGetCategories.mockResolvedValue({ data: { primary_category: 'life-coach', categories: ['life-coach'] } });
  hostUpdateCategories.mockResolvedValue({ data: { primary_category: 'life-coach', categories: ['life-coach'], services_cleared: 0 } });
});

const mine = (limit, categories = ['life-coach']) =>
  hostGetCategories.mockResolvedValue({ data: { primary_category: 'life-coach', categories, limit } });

test('a plan with limit 0 is locked with an upgrade link', async () => {
  mine(0);
  renderIn(<CategoriesSection onSaved={() => {}} />);
  expect(await screen.findByText(/Life Coach/)).toBeTruthy();
  expect(screen.getByText(/Fixed on your plan/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /upgrade/i })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /save categor/i })).toBeNull();
});

test('unlimited (-1) is not locked and can save several categories', async () => {
  mine(-1);
  renderIn(<CategoriesSection onSaved={() => {}} />);
  fireEvent.click(await screen.findByText('Business Coach')); // add a 2nd
  expect(screen.queryByText(/Fixed on your plan/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /save categor/i }));
  await waitFor(() => expect(hostUpdateCategories).toHaveBeenCalled());
  const payload = hostUpdateCategories.mock.calls[0][0];
  expect(payload.primary_category).toBe('life-coach');
  expect(payload.categories).toContain('business-coach');
});

test('Starter (limit 1) can swap its category, not locked', async () => {
  mine(1);
  renderIn(<CategoriesSection onSaved={() => {}} />);
  expect(await screen.findByText(/Swap your category/)).toBeTruthy();
  expect(screen.queryByText(/Fixed on your plan/)).toBeNull();
  fireEvent.click(screen.getByText('AI Engineer'));
  fireEvent.click(screen.getByRole('button', { name: /save categor/i }));
  await waitFor(() => expect(hostUpdateCategories).toHaveBeenCalled());
  expect(hostUpdateCategories.mock.calls[0][0]).toEqual({ primary_category: 'ai-engineer', categories: ['ai-engineer'] });
});

test('a lapsed Pro host (3 saved, limit 1) is not stuck: saves down to 1', async () => {
  mine(1, ['life-coach', 'business-coach', 'ai-engineer']);
  renderIn(<CategoriesSection onSaved={() => {}} />);
  fireEvent.click(await screen.findByRole('button', { name: /save categor/i }));
  await waitFor(() => expect(hostUpdateCategories).toHaveBeenCalled());
  expect(hostUpdateCategories.mock.calls[0][0]).toEqual({ primary_category: 'life-coach', categories: ['life-coach'] });
});
