import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: {
    id: 'host-1',
    name: 'Aarav Mehta',
    profession: 'Product Coach',
    location: 'Pune',
    bio: 'Helping founders ship faster.',
    username: 'aaravmehta',
    plan: 'pro',
    theme_color: '#960D32',
    whatsapp_verified: true,
    linkedin_verified: false,
    social_links: { instagram: 'https://instagram.com/aarav' },
    token: 'tok',
    refresh_token: 'rtok',
  },
  updateUser: vi.fn(),
  connectLinkedin: vi.fn(async () => {}),
  updateProfile: vi.fn(async (body) => ({ data: body })),
  checkUsername: vi.fn(async () => ({ data: { available: true } })),
  changeUsername: vi.fn(async (u) => ({ data: { username: u } })),
  getCategories: vi.fn(async () => ({
    data: [
      { slug: 'product-coaching', label: 'Product Coaching', group: 'Business' },
      { slug: 'startup-advisory', label: 'Startup Advisory', group: 'Business' },
      { slug: 'yoga', label: 'Yoga', group: 'Wellness' },
    ],
  })),
  hostGetCategories: vi.fn(async () => ({
    data: { limit: 3, primary_category: 'product-coaching', categories: ['product-coaching'] },
  })),
  hostUpdateCategories: vi.fn(async (body) => ({ data: body })),
  getMyServices: vi.fn(async () => ({ data: [{ id: 's1' }] })),
  getAvailability: vi.fn(async () => ({ data: { days: [1] } })),
  getMyKyc: vi.fn(async () => ({ data: { status: 'approved' } })),
  markLinkShared: vi.fn(),
  getFeatureFlags: vi.fn(async () => ({
    data: {
      dashboard_v2: true,
      cover_photo: true,
      social_links: true,
      theme_colors: true,
      custom_hex_color: true,
    },
  })),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mocks.user,
    updateUser: mocks.updateUser,
    connectLinkedin: mocks.connectLinkedin,
  }),
}));

vi.mock('../services/api', () => ({
  updateProfile: mocks.updateProfile,
  checkUsername: mocks.checkUsername,
  changeUsername: mocks.changeUsername,
  getCategories: mocks.getCategories,
  hostGetCategories: mocks.hostGetCategories,
  hostUpdateCategories: mocks.hostUpdateCategories,
  getMyServices: mocks.getMyServices,
  getAvailability: mocks.getAvailability,
  getMyKyc: mocks.getMyKyc,
  markLinkShared: mocks.markLinkShared,
  getFeatureFlags: mocks.getFeatureFlags,
}));

vi.mock('../hooks/useFeatureFlags', () => ({
  default: () => ({
    flags: {
      dashboard_v2: true,
      cover_photo: true,
      social_links: true,
      theme_colors: true,
      custom_hex_color: true,
    },
    loading: false,
  }),
}));

vi.mock('../components/common/FeatureGate', () => ({
  default: ({ children }) => <>{children}</>,
}));

vi.mock('../components/qr-system/QrShareKit', () => ({
  default: ({ url }) => <div data-testid="qr-share-kit">{url}</div>,
}));

import YourPage from '../pages/grow/YourPage';
import SetupGuide from '../components/dashboard/SetupGuide';

const setDesktop = (matches) => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
};

const renderPage = () => render(
  <MemoryRouter initialEntries={['/dashboard/grow/page']}>
    <YourPage />
  </MemoryRouter>,
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = {
    id: 'host-1',
    name: 'Aarav Mehta',
    profession: 'Product Coach',
    location: 'Pune',
    bio: 'Helping founders ship faster.',
    username: 'aaravmehta',
    plan: 'pro',
    theme_color: '#960D32',
    whatsapp_verified: true,
    linkedin_verified: false,
    social_links: { instagram: 'https://instagram.com/aarav' },
    token: 'tok',
    refresh_token: 'rtok',
  };
  setDesktop(true);
});

afterEach(() => {
  document.body.style.overflow = '';
});

describe('YourPage — redesigned Instagram/Linktree editor', () => {
  test('renders Profile heading wired to aria-labelledby and pure desktop Live Preview', async () => {
    renderPage();
    const heading = await screen.findByRole('heading', { name: 'Profile' });
    expect(heading.id).toBe('yp-profile');
    expect(screen.getByTitle('Live preview of your booking page')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /share/i }).length).toBeGreaterThan(0);
  });

  test('Booking link sheet validates and saves a new username', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /booking link/i }));
    const handleInput = await screen.findByLabelText(/your handle/i);
    fireEvent.change(handleInput, { target: { value: 'aarav-new' } });
    fireEvent.click(screen.getByRole('button', { name: /save link/i }));

    await waitFor(() => {
      expect(mocks.changeUsername).toHaveBeenCalledWith('aarav-new');
    });
    expect(mocks.updateUser).toHaveBeenCalledWith(expect.objectContaining({ username: 'aarav-new' }));
  });

  test('editing profile fields shows save bar and saves via updateProfile', async () => {
    renderPage();
    const nameInput = await screen.findByLabelText('Name');
    fireEvent.change(nameInput, { target: { value: 'Aarav M.' } });

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mocks.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'Aarav M.' }));
    });
    expect(mocks.updateUser).toHaveBeenCalled();
  });

  test('Social links sheet shows Connect LinkedIn as first choice and triggers connectLinkedin', async () => {
    renderPage();
    const socialRow = await screen.findByRole('button', { name: /social links/i });
    fireEvent.click(socialRow);

    const connectBtn = await screen.findByRole('button', { name: /connect linkedin/i });
    expect(connectBtn).toBeTruthy();

    fireEvent.click(connectBtn);
    await waitFor(() => {
      expect(mocks.connectLinkedin).toHaveBeenCalledWith('/dashboard/grow/page');
    });
  });

  test('auto-saves unsaved edits before redirecting to Connect LinkedIn', async () => {
    renderPage();
    const bioInput = await screen.findByLabelText('Bio');
    fireEvent.change(bioInput, { target: { value: 'Updated bio before OAuth.' } });

    fireEvent.click(screen.getByRole('button', { name: /social links/i }));
    fireEvent.click(await screen.findByRole('button', { name: /connect linkedin/i }));

    await waitFor(() => {
      expect(mocks.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ bio: 'Updated bio before OAuth.' }));
      expect(mocks.connectLinkedin).toHaveBeenCalledWith('/dashboard/grow/page');
    });
  });

  test('clicking Share without a username opens the Booking link sheet directly', async () => {
    mocks.user.username = '';
    renderPage();
    const shareBtns = await screen.findAllByRole('button', { name: /share/i });
    fireEvent.click(shareBtns[0]);
    expect(await screen.findByLabelText(/your handle/i)).toBeTruthy();
  });

  test('Social links sheet allows manual LinkedIn link fallback and shows verified state when connected', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /social links/i }));

    fireEvent.click(await screen.findByRole('button', { name: /or add linkedin link manually/i }));
    const liInput = await screen.findByLabelText(/linkedin profile url/i);
    fireEvent.change(liInput, { target: { value: 'aarav-mehta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.getByText(/LinkedIn, Instagram/i)).toBeTruthy();
  });

  test('shows LinkedIn (Connected) when user.linkedin_verified is true', async () => {
    mocks.user.linkedin_verified = true;
    renderPage();
    expect(await screen.findByText(/LinkedIn \(Connected\)/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /social links/i }));
    expect(await screen.findByText(/LinkedIn Verified/i)).toBeTruthy();
  });

  test('Category sheet supports searching, selecting, and saving categories', async () => {
    renderPage();
    await waitFor(() => expect(mocks.hostGetCategories).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /category/i }));
    const search = await screen.findByLabelText(/search categories/i);
    fireEvent.change(search, { target: { value: 'Startup' } });

    expect(screen.queryByText('Yoga')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /startup advisory/i }));
    fireEvent.click(screen.getByRole('button', { name: /save category/i }));

    await waitFor(() => {
      expect(mocks.hostUpdateCategories).toHaveBeenCalledWith({
        primary_category: 'product-coaching',
        categories: ['product-coaching', 'startup-advisory'],
      });
    });
  });

  test('Custom hex colour sheet validates invalid hex codes inline', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /custom hex/i }));

    const hexInput = await screen.findByLabelText(/hex code/i);
    fireEvent.change(hexInput, { target: { value: '#123' } });
    fireEvent.click(screen.getByRole('button', { name: /apply colour/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/valid 6-digit hex/i);

    fireEvent.change(hexInput, { target: { value: '#1D4ED8' } });
    fireEvent.click(screen.getByRole('button', { name: /apply colour/i }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  test('Mobile viewport: pins Preview & Share in thumb zone, defers iframe, and exposes Website embed', async () => {
    setDesktop(false);
    renderPage();

    // Desktop iframe is not mounted on mobile until Preview sheet is opened
    expect(screen.queryByTitle('Live preview of your booking page')).toBeNull();

    // PinnedBar has Preview button; clicking it opens bottom sheet with iframe
    const previewBtn = await screen.findByRole('button', { name: /^preview$/i });
    fireEvent.click(previewBtn);
    expect(await screen.findByTitle('Live preview of your booking page')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Website embed is accessible on mobile via "Add to your website" row
    fireEvent.click(screen.getByRole('button', { name: /add to your website/i }));
    expect(await screen.findByRole('link', { name: /wordpress plugin/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /copy code/i })).toBeTruthy();
  });

  test('SetupGuide keeps role="progressbar" separate from <ul> list semantics', () => {
    const { container } = render(
      <SetupGuide
        steps={[
          { key: 'service', done: true, title: 'Add what you sell', body: 'Body', cta: 'See catalog', to: '/dashboard/catalog' },
          { key: 'payouts', done: false, title: 'Set up payouts', body: 'Body', cta: 'Verify now', to: '/dashboard/kyc' },
        ]}
      />,
    );
    const ul = container.querySelector('ul');
    expect(ul?.getAttribute('role')).toBeNull();
    const progressbar = screen.getByRole('progressbar', { name: /setup progress/i });
    expect(progressbar.getAttribute('aria-valuenow')).toBe('1');
  });
});
