import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/api', () => ({
  getProfessionServices: vi.fn(),
}));
import { getProfessionServices } from '../services/api';
import ProfessionServices from '../pages/services/ProfessionServices';

test('renders profession hero + one card per service', async () => {
  getProfessionServices.mockResolvedValue({ data: {
    profession: { slug: 'photographer', label: 'Photographer', group_label: 'Creative' },
    services: [
      { name: 'Wedding Photography', slug: 'wedding-photography', description: 'd1', icon: null },
      { name: 'Drone Photography',   slug: 'drone-photography',   description: 'd2', icon: null },
    ],
  }});
  render(
    <MemoryRouter initialEntries={['/services/photographer']}>
      <Routes><Route path="/services/:profession" element={<ProfessionServices />} /></Routes>
    </MemoryRouter>
  );
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Photographer/));
  expect(screen.getAllByRole('link', { name: /find professionals/i })).toHaveLength(2);
});

// SEO-002: the server says whether supply clears the real-host threshold.
test.each([[false, 'noindex,follow'], [true, null]])('indexable=%s -> robots %s', async (indexable, robots) => {
  document.head.querySelector('meta[name="robots"]')?.remove();
  getProfessionServices.mockResolvedValue({ data: {
    profession: { slug: 'photographer', label: 'Photographer', group_label: 'Creative' },
    services: [{ name: 'Wedding Photography', slug: 'wedding-photography', description: 'd1', icon: null }],
    indexable,
  }});
  render(
    <MemoryRouter initialEntries={['/services/photographer']}>
      <Routes><Route path="/services/:profession" element={<ProfessionServices />} /></Routes>
    </MemoryRouter>
  );
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Photographer/));
  // The <Seo> head write lands in an effect after the heading renders, so wait
  // for it too (asserting right after the heading was flaky in CI).
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null).toBe(robots));
});

test('unknown profession renders the 404 page in place (no redirect)', async () => {
  getProfessionServices.mockRejectedValue({ response: { status: 404 } });
  render(
    <MemoryRouter initialEntries={['/services/nope']}>
      <Routes><Route path="/services/:profession" element={<ProfessionServices />} /></Routes>
    </MemoryRouter>
  );
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
});

// Catalogue services are not supply: with no hosts the page says so and invites professionals.
test.each([
  [[], /No photographers are listed here yet/, /^No photographers are listed on Meeticulous yet/],
  [[{ username: 'asha', name: 'Asha' }], /1 photographer is|book photographers online/i, /^1 photographer on Meeticulous/],
])('copy follows the number of real hosts (%#)', async (hosts, intro, description) => {
  getProfessionServices.mockResolvedValue({ data: {
    profession: { slug: 'photographer', label: 'Photographer', group_label: 'Creative' },
    services: [{ name: 'Wedding Photography', slug: 'wedding-photography', description: 'd1', icon: null }],
    hosts,
  }});
  render(
    <MemoryRouter initialEntries={['/services/photographer']}>
      <Routes><Route path="/services/:profession" element={<ProfessionServices />} /></Routes>
    </MemoryRouter>
  );
  expect(await screen.findByText(intro)).toBeInTheDocument();
  const invite = screen.queryByRole('link', { name: 'Create your page' });
  if (hosts.length) expect(invite).toBeNull();
  else expect(invite).toHaveAttribute('href', '/become-a-host');
  await waitFor(() => expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(description));
});
