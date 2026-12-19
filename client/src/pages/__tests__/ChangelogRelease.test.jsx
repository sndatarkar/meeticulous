import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ChangelogRelease from '../ChangelogRelease';
import { Faces } from '../Changelog';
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

describe('Changelog credits', () => {
  it('names the people who worked on a release, with roles', () => {
    renderAt('2.3.0');
    expect(screen.getByRole('heading', { name: 'People who worked on this update' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shubham Datarkar' })).toHaveAttribute('href', '/sndatarkar');
    expect(screen.getByText('Principal Engineer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aastha Nikhare' })).toHaveAttribute('href', '/aastha-nikhare');
    expect(screen.getByText('Product Designer')).toBeInTheDocument();
    expect(screen.queryByText('Mohini Daf')).toBeNull();
    expect(screen.queryByText('Tithi')).toBeNull();
  });

  it('credits Mohini on 1.3.0 and 1.4.0 only, and lists the team as JSON-LD authors', () => {
    const { unmount } = renderAt('2.5.0');
    expect(screen.queryByText('Mohini Daf')).toBeNull();
    unmount();
    renderAt('1.3.0');
    expect(screen.getByText('Mohini Daf')).toBeInTheDocument();
    expect(screen.getByText('Web Designer')).toBeInTheDocument();
    const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((e) => e.textContent).join('');
    expect(ld).toContain('"jobTitle":"Principal Engineer"');
    expect(ld).toContain('"name":"Mohini Daf"');
  });

  it('shows at most 3 faces on a sign, then +N', () => {
    const four = [1, 2, 3, 4].map((i) => ({ name: `Person ${i}` }));
    const { container } = render(<Faces people={four} />);
    expect(container.querySelectorAll('.cl-face').length).toBe(4); // 3 faces + the +1 bubble
    expect(container.querySelector('.cl-face--more').textContent).toBe('+1');
    const { container: two } = render(<Faces people={four.slice(0, 2)} />);
    expect(two.querySelector('.cl-face--more')).toBeNull();
  });
});
