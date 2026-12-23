import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CatalogSections } from '../components/profile/ProfileTabs';

const SECTIONS = [{ key: 'a', heading: 'What you learn', paras: ['p1'] }];

describe('CatalogSections', () => {
  it('keeps self-styled legacy headings when a colour map is passed (CoursePage)', () => {
    render(<CatalogSections sections={SECTIONS} C={{ text: 'red', secondary: 'blue' }} />);
    const h2 = screen.getByRole('heading', { name: 'What you learn' });
    expect(h2.className).toContain('font-display');
    expect(h2.style.color).toBe('red');
    expect(h2.closest('section').className).toBe('mt-10');
  });

  it('uses profile classes on HostProfile (no colour map)', () => {
    render(<CatalogSections sections={SECTIONS} />);
    const h2 = screen.getByRole('heading', { name: 'What you learn' });
    expect(h2.className).toContain('hp-section-title');
  });
});
