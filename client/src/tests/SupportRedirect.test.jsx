import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';

// /support was a "Coming soon" dead end linked from the composer + AiSensy.
const auth = { user: null, loading: false };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
import Support from '../pages/Support';

const at = () => render(
  <MemoryRouter initialEntries={['/support']}>
    <Routes>
      <Route path="/support" element={<Support />} />
      <Route path="/help" element={<p>help page</p>} />
      <Route path="/dashboard/chat" element={<p>host chat</p>} />
    </Routes>
  </MemoryRouter>,
);

describe('/support', () => {
  it('logged-out visitor is redirected to /help', () => {
    auth.user = null; at();
    expect(screen.getByText('help page')).toBeInTheDocument();
  });
  it('logged-in host goes to /dashboard/chat', () => {
    auth.user = { id: 'u1', is_host: true }; at();
    expect(screen.getByText('host chat')).toBeInTheDocument();
  });
  it('logged-in guest goes to /help', () => {
    auth.user = { id: 'u2', is_host: false }; at();
    expect(screen.getByText('help page')).toBeInTheDocument();
  });
  it('waits for auth to restore before deciding (cold load of a logged-in host)', () => {
    auth.user = null; auth.loading = true;
    const { rerender } = at();
    expect(screen.queryByText('help page')).not.toBeInTheDocument();
    auth.user = { id: 'u1', is_host: true }; auth.loading = false;
    rerender(
      <MemoryRouter initialEntries={['/support']}>
        <Routes>
          <Route path="/support" element={<Support />} />
          <Route path="/help" element={<p>help page</p>} />
          <Route path="/dashboard/chat" element={<p>host chat</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('host chat')).toBeInTheDocument();
    auth.loading = false;
  });
});
