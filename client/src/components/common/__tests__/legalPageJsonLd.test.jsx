import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const seoProps = vi.fn();
vi.mock('../Seo', () => ({ default: (p) => { seoProps(p); return null; } }));
import LegalLayout, { legalIsoDate } from '../LegalLayout';

// Legal pages: WebPage JSON-LD whose dateModified is the page's own "Last updated" text.
describe('LegalLayout schema', () => {
  it('parses the visible date, locale-free', () => {
    expect(legalIsoDate('28 November 2026')).toBe('2026-11-28');
    expect(legalIsoDate('2 November 2026')).toBe('2026-11-02');
    expect(legalIsoDate('sometime')).toBe('');
  });

  it('emits WebPage with dateModified and a matching <time>', () => {
    const { container } = render(<MemoryRouter><LegalLayout title="Privacy Policy" updated="28 November 2026" current="/privacy">x</LegalLayout></MemoryRouter>);
    const ld = seoProps.mock.calls.at(-1)[0].jsonLd;
    expect(ld).toMatchObject({ '@type': 'WebPage', url: 'https://meeticulous.com/privacy', name: 'Privacy Policy', dateModified: '2026-11-28' });
    expect(container.querySelector('time').getAttribute('datetime')).toBe('2026-11-28');
  });
});
