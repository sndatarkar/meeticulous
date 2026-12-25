import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import AuthBrandPanel from '../AuthBrandPanel';

// SEO audit M-4: only Pro is 0%; Starter pays 9%. Never claim a bare "0% commission".
describe('AuthBrandPanel claims', () => {
  it('qualifies every 0% claim with Pro and never says "Paid instantly"', () => {
    const { container } = render(<MemoryRouter><AuthBrandPanel /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Meeticulous — home' }).getAttribute('href')).toBe('/');
    const text = container.textContent;
    expect(text).not.toMatch(/paid instantly/i);
    const zero = text.match(/0% [^.]*?commission[^.]*/gi) || [];
    expect(zero.length).toBeGreaterThan(0);
    zero.forEach((s) => expect(s).toMatch(/Pro/));
  });
});
