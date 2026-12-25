import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CommissionMeter from './CommissionMeter';

const setup = (props) => render(<MemoryRouter><CommissionMeter {...props} /></MemoryRouter>);
const line = /Pro would have saved you/i;

describe('CommissionMeter (free→Pro conversion)', () => {
  it('is blunt once the real saving exceeds the Pro yearly price, and attributes the CTA', () => {
    setup({ commissionPaid: 2340, isFree: true, src: 'earnings' }); // 2,340 / 9% × 6.54%
    expect(screen.getByText(/saved you ₹1,700, more than it costs/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go pro|keep every rupee/i }))
      .toHaveAttribute('href', '/dashboard/upgrade?src=earnings');
  });

  it('stays gentle while the saving is below the price, even when the commission is above it', () => {
    setup({ commissionPaid: 1300, isFree: true });
    expect(screen.getByText(/paid ₹1,300 in commission. Pro would have saved you about ₹945/i)).toBeInTheDocument();
    expect(screen.queryByText(/more than it costs/i)).toBeNull();
  });

  it('uses the saving the server sent, and works it out only when that is missing', () => {
    setup({ commissionPaid: 1300, proSaving: 812, isFree: true });
    expect(screen.getByText(/saved you about ₹812/i)).toBeInTheDocument();
  });

  it('defaults the attribution src to "commission"', () => {
    setup({ commissionPaid: 500, isFree: true });
    expect(screen.getByRole('link', { name: /go pro|keep every rupee/i }))
      .toHaveAttribute('href', '/dashboard/upgrade?src=commission');
  });

  it('hides for a paid (Pro) host', () => {
    setup({ commissionPaid: 2340, isFree: false });
    expect(screen.queryByText(line)).toBeNull();
  });

  it('hides when no commission has been paid yet', () => {
    setup({ commissionPaid: 0, isFree: true });
    expect(screen.queryByText(line)).toBeNull();
  });

  it('hides for the session when dismissed', () => {
    setup({ commissionPaid: 2340, isFree: true });
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText(line)).toBeNull();
  });
});
