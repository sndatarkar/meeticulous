import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnkurDock from '../components/profile/AnkurDock';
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

describe('AnkurDock footer clamp', () => {
  it('clamps against the LAST footer (site Footer), not a testimonial <footer>', async () => {
    const rect = (top) => () => ({ top, bottom: top + 10, left: 0, right: 0, width: 0, height: 10 });
    const { container } = render(
      <MemoryRouter>
        <div className="host-profile">
          <blockquote><footer data-t="testimonial" /></blockquote>
          <footer data-t="site" />
          <AnkurDock firstName="A" username="a" />
        </div>
      </MemoryRouter>,
    );
    container.querySelector('[data-t="testimonial"]').getBoundingClientRect = rect(100);
    container.querySelector('[data-t="site"]').getBoundingClientRect = rect(window.innerHeight - 50);
    window.dispatchEvent(new Event('scroll'));
    const dock = container.querySelector('.hp-mac-dock');
    await vi.waitFor(() => expect(dock.style.bottom).toBe(`${(window.innerWidth < 1024 ? 74 : 20) + 50}px`));
    expect(dock.style.visibility).toBe('');

    // A footer that fills the screen leaves no room: hide, never sit on the header.
    container.querySelector('[data-t="site"]').getBoundingClientRect = rect(60);
    window.dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect(dock.style.visibility).toBe('hidden'));
  });


  it('steps aside while the guest types elsewhere on the page', () => {
    const { container } = render(
      <MemoryRouter>
        <AnkurDock firstName="A" username="a" />
      </MemoryRouter>,
    );
    expect(container.querySelector('.hp-mac-dock').className).toContain('mt-hide-while-typing');
  });
});
