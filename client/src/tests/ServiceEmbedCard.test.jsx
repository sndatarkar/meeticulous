// Service embed price row: ₹1,499 wrapped "per session" and "Book now" onto two lines
// (founder, 2026-12-10). Prices go up to 5 digits, so price, unit and CTA never break.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ServiceEmbedCard } from '../components/community/PostEmbeds';

const svc = (price) => ({ id: 's1', title: 'Funnel Teardown', duration: 45, price, booking_url: '/x?service=s1' });

describe('ServiceEmbedCard price row', () => {
  it('formats a 5-digit price in Indian grouping', () => {
    render(<MemoryRouter><ServiceEmbedCard service={svc(99999)} /></MemoryRouter>);
    expect(screen.getByText('₹99,999')).toBeTruthy();
  });

  it('keeps price, unit and Book now on one line each', () => {
    render(<MemoryRouter><ServiceEmbedCard service={svc(14999)} /></MemoryRouter>);
    for (const el of [screen.getByText('₹14,999'), screen.getByText('/ session'), screen.getByText('Book now')]) {
      expect(el.className).toMatch(/whitespace-nowrap/);
    }
    expect(screen.getByText('Book now').className).toMatch(/shrink-0/);
  });
});
