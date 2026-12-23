import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import JobDetail from '../JobDetail';
import { getJobBySlug } from '../../components/careers/careersContent';

// ErrorPage (the unknown-slug 404) lazy-imports analytics in a useEffect. Unmocked and
// un-awaited, that import could land after jsdom teardown (EnvironmentTeardownError).
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('../../services/analytics', () => ({ analytics: { track } }));
vi.mock('../../services/analytics/events', () => ({ EVENTS: { ERROR_PAGE_VIEWED: 'error_page_viewed' } }));

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/careers/:jobSlug" element={<JobDetail />} />
      </Routes>
    </MemoryRouter>
  );

describe('JobDetail page', () => {
  // Every role is closed today; open one to test the page itself.
  const role = getJobBySlug('digital-marketeer');
  beforeEach(() => { role.status = 'open'; });
  afterEach(() => { role.status = 'closed'; });

  it('renders a known role with its meta + apply mailto', () => {
    renderAt('/careers/digital-marketeer');
    expect(screen.getByRole('heading', { name: /digital marketeer/i })).toBeInTheDocument();
    expect(screen.getByText(/responsibilities/i)).toBeInTheDocument();
    const apply = screen.getByRole('link', { name: /apply by email/i });
    expect(apply.getAttribute('href')).toMatch(/^mailto:team@meeticulous\.com\?subject=/);
  });

  it('prepares an application email without claiming it has been submitted', () => {
    renderAt('/careers/digital-marketeer');
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Test Applicant' } });
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'applicant@example.com' } });
    fireEvent.change(screen.getByLabelText(/résumé or portfolio link/i), { target: { value: 'https://example.com/portfolio' } });
    fireEvent.change(screen.getByLabelText(/why you’re a fit/i), { target: { value: 'I build thoughtful campaigns.' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Prepare application' }).closest('form'));
    const link = screen.getByRole('link', { name: 'Open email draft' });
    const url = new URL(link.getAttribute('href'));
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('team@meeticulous.com');
    expect(url.searchParams.get('subject')).toContain('Digital Marketeer');
    expect(url.searchParams.get('body')).toContain('Test Applicant');
    expect(url.searchParams.get('body')).toContain('https://example.com/portfolio');
    expect(screen.queryByText('Application received')).toBeNull();
  });

  it('shows the branded 404 with a careers CTA for an unknown slug', async () => {
    renderAt('/careers/nope-not-real');
    expect(screen.getByText(/role.*(not|no longer).*(found|open|available)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back to careers/i })).toBeInTheDocument();
    // Let the lazy analytics import settle inside the test, not after teardown.
    await waitFor(() => expect(track).toHaveBeenCalledWith('error_page_viewed', expect.objectContaining({ code: '404' })));
  });

  it('shows the same page for a closed role', async () => {
    role.status = 'closed';
    renderAt('/careers/digital-marketeer');
    expect(screen.getByText(/role.*no longer.*available/i)).toBeInTheDocument();
    await waitFor(() => expect(track).toHaveBeenCalled());
  });
});
