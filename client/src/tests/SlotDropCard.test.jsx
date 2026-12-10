import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SlotDropCard } from '../components/community/PostEmbeds';

describe('SlotDropCard', () => {
  it('each open slot links to the booking page with that slot pre-picked', () => {
    const start = '2027-01-05T04:00:00.000Z';
    render(<MemoryRouter><SlotDropCard slotDrop={{
      service: { title: 'SEO Consultation', duration: 30, price: 0, booking_url: '/shubham/booking/seo-consultation' },
      slots: [{ start, booked: false }],
    }} /></MemoryRouter>);
    expect(screen.getByText(/book slot/i).closest('a').getAttribute('href'))
      .toBe(`/shubham/booking/seo-consultation?slot=${encodeURIComponent(start)}`);
  });
});
