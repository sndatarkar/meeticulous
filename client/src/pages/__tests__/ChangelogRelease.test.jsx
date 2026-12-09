import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ChangelogRelease from '../ChangelogRelease';
import { RELEASES, releaseIso } from '../../data/changelog';

const renderAt = (v) => {
  return render(
    <MemoryRouter initialEntries={[`/changelog/${v}`]}>
      <Routes><Route path="/changelog/:version" element={<ChangelogRelease />} /></Routes>
    </MemoryRouter>,
  );
};

describe('ChangelogRelease SEO (audit M-6)', () => {
  it('every release has a parseable date', () => {
    RELEASES.forEach((r) => expect(releaseIso(r), r.version).toMatch(/^\d{4}-\d{2}-\d{2}$/));
    expect(releaseIso({ date: 'Dec 8, 2026' })).toBe('2026-12-08');
    expect(releaseIso({ date: 'someday' })).toBeUndefined();
  });

  it('renders <time dateTime>, 4+ headings and datePublished JSON-LD', () => {
    const { container } = renderAt('2.1.0');
    expect(container.querySelector('time').getAttribute('datetime')).toBe('2026-12-08');
    expect(screen.getAllByRole('heading').length).toBeGreaterThanOrEqual(4);
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((e) => e.textContent).join('');
    expect(ld).toContain('"datePublished":"2026-12-08"');
  });
});
