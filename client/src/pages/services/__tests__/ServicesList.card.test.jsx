import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const api = vi.hoisted(() => ({ svcGetAll: vi.fn(), svcDelete: vi.fn(), svcToggle: vi.fn(), svcDuplicate: vi.fn() }));
vi.mock('../../../services/api', async (orig) => ({ ...(await orig()), ...api }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { username: 'asha' } }) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => navigate }));

import ServicesList from '../ServicesList';

const SERVICE = {
  id: 's1', title: 'Growth Sprint Workshop', short_description: 'A working session.',
  price: 999, meeting_mode: 'online', duration: 90, total_bookings: 6, is_active: true, slug: 'growth-sprint',
  created_at: '2026-12-01T00:00:00Z', thumbnail_url: 'https://img.test/cover.jpg',
};

const renderList = async (services = [SERVICE]) => {
  api.svcGetAll.mockResolvedValue({ data: services });
  const view = render(<MemoryRouter><ServicesList /></MemoryRouter>);
  await screen.findByText(services[0].title);
  return view;
};

describe('ServicesList cards', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows the facts and cover, and the body opens the editor', async () => {
    const { container } = await renderList();
    expect(screen.getByText('90 min · Online · 6 booked')).toBeInTheDocument();
    expect(container.querySelector('article img')).toHaveAttribute('src', SERVICE.thumbnail_url);
    fireEvent.click(screen.getByText(SERVICE.title));
    expect(navigate).toHaveBeenCalledWith('/dashboard/service/edit/s1', undefined);
  });

  it('the switch calls the existing toggle API and refreshes without blanking the list', async () => {
    api.svcToggle.mockResolvedValue({});
    await renderList();
    fireEvent.click(screen.getByRole('switch', { name: /hide growth sprint/i }));
    await waitFor(() => expect(api.svcGetAll).toHaveBeenCalledTimes(2));
    expect(api.svcToggle).toHaveBeenCalledWith('s1');
    expect(screen.getByText(SERVICE.title)).toBeInTheDocument();
  });

  it('search still narrows the list', async () => {
    await renderList([SERVICE, { ...SERVICE, id: 's2', title: 'Intro call', short_description: '' }]);
    fireEvent.change(screen.getByPlaceholderText(/search services/i), { target: { value: 'intro' } });
    expect(screen.queryByText(SERVICE.title)).toBeNull();
    expect(screen.getByText('Intro call')).toBeInTheDocument();
  });
});
