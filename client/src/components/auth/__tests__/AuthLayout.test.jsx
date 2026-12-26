import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import AuthLayout from '../AuthLayout';

const view = (props) => render(<MemoryRouter><AuthLayout {...props}><p>form</p></AuthLayout></MemoryRouter>);

describe('AuthLayout', () => {
  it('both logos open the homepage', () => {
    view();
    const links = screen.getAllByRole('link', { name: 'Meeticulous — home' });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/', '/']); // one per screen size, CSS shows one
  });

  it('each side shows its own features, and the code step can leave the short list out', () => {
    const { container, unmount } = view({ side: 'guest' });
    expect(container.textContent).toContain('Your bookings,');
    expect(container.querySelectorAll('.auth-mini li')).toHaveLength(4);
    unmount();
    const code = view({ side: 'host', features: false });
    expect(code.container.textContent).toContain('Your own booking page');
    expect(code.container.querySelector('.auth-mini')).toBeNull();
  });

  it.each(['host', 'guest'])('%s phone labels are two words each', (side) => {
    const { container } = view({ side });
    const labels = [...container.querySelectorAll('.auth-mini li')].map((li) => li.textContent);
    expect(labels).toHaveLength(4);
    labels.forEach((l) => expect(l.split(' ')).toHaveLength(2));
  });

  // Guests can only move a booking themselves when the host is on Pro, and nothing is paid out instantly.
  it.each(['host', 'guest'])('%s side makes no promise the product does not keep', (side) => {
    const text = view({ side }).container.textContent;
    expect(text).not.toMatch(/reschedule anytime|paid instantly|0% commission|no commission/i);
  });
});
