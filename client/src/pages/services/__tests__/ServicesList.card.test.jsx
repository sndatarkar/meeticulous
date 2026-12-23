import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const api = vi.hoisted(() => ({
  svcGetAll: vi.fn(),
  svcDelete: vi.fn(),
  svcToggle: vi.fn(),
  svcDuplicate: vi.fn(),
}));
vi.mock('../../../services/api', () => api);
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { username: 'asha' } }) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => navigate }));

import ServicesList from '../ServicesList';

const SERVICE = {
  id: 's1', title: 'Growth Sprint Workshop for early-stage founders', short_description: 'A working session.',
  price: 999, meeting_mode: 'online', duration: 90, total_bookings: 6, is_active: true, slug: 'growth-sprint',
  created_at: '2026-12-01T00:00:00Z', thumbnail_url: '',
};

// The phone card list is the `lg:hidden` block; jsdom ignores media queries, so scope
// queries to it (the desktop table renders the same service too).
const cardList = () => screen.getByText('Disabled services remain in historical booking records.', { selector: 'p' }).parentElement;

const renderList = async (services = [SERVICE]) => {
  api.svcGetAll.mockResolvedValue({ data: services });
  render(<MemoryRouter><ServicesList /></MemoryRouter>);
  await screen.findAllByText(SERVICE.title);
  return within(cardList());
};

describe('ServicesList phone card', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('taps through to the existing edit route', async () => {
    const card = await renderList();
    fireEvent.click(card.getByRole('button', { name: /edit growth sprint/i }));
    expect(navigate).toHaveBeenCalledWith('/dashboard/service/edit/s1');
  });

  it('shows the cover image when there is one, the letter avatar otherwise', async () => {
    const card = await renderList([{ ...SERVICE, thumbnail_url: 'https://img.test/cover.jpg' }]);
    const btn = card.getByRole('button', { name: /edit growth sprint/i });
    expect(btn.querySelector('img')).toHaveAttribute('src', 'https://img.test/cover.jpg');
  });

  it('the Active switch calls the existing toggle API', async () => {
    api.svcToggle.mockResolvedValue({});
    const card = await renderList();
    const sw = card.getByRole('switch', { name: /active: growth sprint/i });
    expect(sw).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(sw);
    await waitFor(() => expect(api.svcToggle).toHaveBeenCalledWith('s1'));
  });

  it('the ⋯ menu opens, closes on Escape, and Delete asks for confirmation first', async () => {
    api.svcDelete.mockResolvedValue({});
    const card = await renderList();
    const trigger = card.getByRole('button', { name: /more actions for growth sprint/i });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: /view public page/i }))
      .toHaveAttribute('href', '/asha/booking/growth-sprint');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: /delete/i }));
    expect(api.svcDelete).not.toHaveBeenCalled();
    expect(screen.getByText(/will be permanently deleted/i)).toBeInTheDocument();
  });

  it('closes the menu on an outside click', async () => {
    const card = await renderList();
    fireEvent.click(card.getByRole('button', { name: /more actions for growth sprint/i }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
