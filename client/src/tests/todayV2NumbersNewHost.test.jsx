import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NewHostNumbers } from '../pages/TodayV2';

describe('NewHostNumbers', () => {
  it('no bookings, no views: one explanatory card, no zero', () => {
    const { container } = render(<NewHostNumbers views={0} onOpen={vi.fn()} />);
    expect(screen.getByText('Your numbers')).toBeTruthy();
    expect(screen.getByText(/show up here once people start visiting your page/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/₹0|\b0\b/);
  });
  it('views but no booking: only the page-views figure', () => {
    render(<NewHostNumbers views={12} onOpen={vi.fn()} />);
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('page views this week')).toBeTruthy();
    expect(screen.queryByText('Your numbers')).toBeNull();
  });
});
