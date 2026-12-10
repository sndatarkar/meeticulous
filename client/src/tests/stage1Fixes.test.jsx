import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminRefunds from '../pages/admin/AdminRefunds';
import Pricing from '../pages/Pricing';
import { PREMIUM_PLAN } from '../data/plans';

describe('Stage 1 UI fixes', () => {
  it('AdminRefunds points admins to live Admin Bookings and Disputes queues', () => {
    render(
      <MemoryRouter>
        <AdminRefunds />
      </MemoryRouter>
    );
    const bookingsLink = screen.getByRole('link', { name: /Open Admin Bookings/i });
    const disputesLink = screen.getByRole('link', { name: /Open Disputes Queue/i });
    expect(bookingsLink.getAttribute('href')).toBe('/admin/bookings');
    expect(disputesLink.getAttribute('href')).toBe('/admin/support/disputes');
  });

  it('Pricing JSON-LD advertises live PREMIUM_PLAN monthly & yearly INR prices (F-08)', () => {
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    const ldScripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    const productSchema = ldScripts
      .flatMap((s) => { try { return [JSON.parse(s.textContent || '{}')].flat(); } catch { return []; } })
      .find((o) => o && o['@type'] === 'Product');
    expect(productSchema).toBeTruthy();
    const prices = productSchema.offers.map((o) => o.price);
    expect(prices).toContain(String(PREMIUM_PLAN.monthly));
    expect(prices).toContain(String(PREMIUM_PLAN.yearly));
    expect(prices).not.toContain('235');
    expect(prices).not.toContain('1179');
  });
});
