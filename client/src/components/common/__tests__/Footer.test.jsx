import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from '../Footer';
import { CREATOR_COLORS, DEFAULT_THEME_COLOR, FREE_COLORS, STUDIO_COLORS, getContrastColor, getContrastRatio, themeTint } from '../../../utils/themeUtils';

afterEach(cleanup);

const renderFooter = () => render(<MemoryRouter><Footer /></MemoryRouter>);
const col = (name) => screen.getByRole('navigation', { name });
const linkIn = (name, text) => [...col(name).querySelectorAll('a')].find((a) => a.textContent === text);
const COLS = ['Features', 'Explore', 'For hosts', 'Resources', 'Company', 'Legal & others'];

describe('<Footer>', () => {
  test("six columns from the founder's final list, at most 9 links each, no logo column", () => {
    renderFooter();
    COLS.forEach((name) => {
      const items = col(name).querySelectorAll('ul > li');
      expect(items.length).toBeGreaterThan(0);
      expect(items.length).toBeLessThanOrEqual(9);
    });
    expect(screen.queryByRole('button', { name: 'Meeticulous' })).toBeNull();
  });

  test('opens on the big "Get started for free" CTA, with no keyword marquee', () => {
    const { container } = renderFooter();
    expect(screen.getByRole('link', { name: /Get started for free/i }).getAttribute('href')).toBe('/become-a-host');
    expect(container.querySelector('.ft-marquee')).toBeNull();
  });

  test('links point at real pages', () => {
    renderFooter();
    const want = [
      ['Features', 'Products', '/features/digital-products'],
      ['Features', 'AI agents', '/agents'],
      ['Explore', 'Hosts', '/explore/hosts'],
      ['Explore', 'Categories', '/services'],
      ['Explore', 'Leaderboards', '/leaderboard'],
      ['For hosts', 'Comparison', '/compare'],
      ['For hosts', 'Earnings calculator', '/earnings-calculator'],
      ['For hosts', 'Host fee schedule', '/host-fees'],
      ['For hosts', 'Industries', '/solutions'],
      ['Resources', 'Newsletter', '/newsletter'],
      ['Resources', 'Guides', '/help/docs'],
      ['Resources', 'Free tools', '/tools'],
      ['Company', 'Our numbers', '/stats'],
      ['Legal & others', 'Guest agreement', '/guest-terms'],
      ['Legal & others', 'Help centre', '/help'],
      ['Legal & others', 'Report a bug', '/report-a-bug'],
    ];
    want.forEach(([c, t, h]) => expect(linkIn(c, t)?.getAttribute('href'), `${c} › ${t}`).toBe(h));
  });

  test('Parent company links out to rajmudramedia.com with UTM tags', () => {
    renderFooter();
    const a = linkIn('Company', 'Parent company');
    const url = new URL(a.getAttribute('href'));
    expect(url.hostname).toBe('rajmudramedia.com');
    expect(url.searchParams.get('utm_source')).toBe('meeticulous');
    expect(url.searchParams.get('utm_medium')).toBe('footer');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
  });

  test('Browse memberships and Marketplace are "Soon": text, not links', () => {
    renderFooter();
    ['Browse memberships', 'Marketplace'].forEach((t) => {
      expect(linkIn('Explore', t)).toBeUndefined();
      const li = [...col('Explore').querySelectorAll('li')].find((x) => x.textContent.startsWith(t));
      expect(li.textContent).toBe(`${t} · Soon`);
    });
  });

  test('badges: Products + Courses (New), Changelog (New), Membership + Marketplace (Soon)', () => {
    renderFooter();
    // Plain words in blush, not pink pills (one colour on the maroon).
    expect(screen.getAllByText('· New')).toHaveLength(3);
    // No open roles today, so no Hiring badge on Careers.
    expect(screen.queryByText('· Hiring')).toBeNull();
    expect(screen.getAllByText('· Soon')).toHaveLength(2);
    screen.getAllByText(/^· /).forEach((el) => expect(el.className).not.toMatch(/bg-pink|rounded-full/));
  });

  test('one CTA: the band; no second "Become a host" link, no lighter stripe', () => {
    renderFooter();
    const signups = screen.getAllByRole('link').filter((a) => a.getAttribute('href') === '/become-a-host');
    expect(signups).toHaveLength(1);
    expect(signups[0].className).not.toContain('bg-maroon');
    expect(col('Features').querySelector('button').className).not.toContain('text-pink');
  });

  test('"WhatsApp us" in Company opens WhatsApp in a new tab', () => {
    renderFooter();
    const a = linkIn('Company', 'WhatsApp us');
    expect(a.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(a.getAttribute('target')).toBe('_blank');
  });

  test('"Cookie settings" reopens the consent banner', () => {
    renderFooter();
    const spy = vi.fn();
    window.addEventListener('consent:open', spy);
    fireEvent.click(screen.getByRole('button', { name: 'Cookie settings' }));
    window.removeEventListener('consent:open', spy);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('phone accordion opens one column at a time', () => {
    renderFooter();
    const head = (name) => col(name).querySelector('button');
    const list = (name) => col(name).querySelector('button + div');
    fireEvent.click(head('Features'));
    expect(head('Features').getAttribute('aria-expanded')).toBe('true');
    expect(list('Features').className).toMatch(/(^| )block( |$)/);
    fireEvent.click(head('Explore'));
    expect(head('Explore').getAttribute('aria-expanded')).toBe('true');
    expect(head('Features').getAttribute('aria-expanded')).toBe('false');
    expect(list('Features').className).toMatch(/(^| )hidden( |$)/);
    fireEvent.click(head('Explore'));
    expect(head('Explore').getAttribute('aria-expanded')).toBe('false');
  });

  test('column headings drop the 44px phone tap height from tablet up', () => {
    renderFooter();
    const head = col('Features').querySelector('button');
    expect(head.className).toContain('min-h-[44px]');
    expect(head.className).toContain('sm:min-h-0');
  });

  test('wordmark sits whole above the bar: © left, socials middle, operator credit right', () => {
    const { container } = renderFooter();
    expect(container.querySelector('.ft-name')).toBeNull();
    const glyphs = [...container.querySelectorAll('.dw-word .dw-glyph')];
    expect(glyphs.map((g) => g.textContent).join('')).toBe('Meeticulous');
    glyphs.forEach((g) => expect(g.getAttribute('aria-hidden')).toBe('true'));
    expect(container.querySelectorAll('.dw-word button[aria-label]')).toHaveLength(4);
    const word = container.querySelector('.dw');
    const copy = screen.getByText(new RegExp(`© ${new Date().getFullYear()} Meeticulous`));
    expect(word.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Operated and Hand crafted by the humans of Rajmudra Media LLP')).toBeTruthy();
  });

  test('bar shows only LinkedIn, Facebook, Instagram, X, linking the brand accounts', () => {
    renderFooter();
    const want = {
      Instagram: 'https://www.instagram.com/meeticulousapp/',
      X: 'https://x.com/meeticulous',
      LinkedIn: 'https://www.linkedin.com/company/meeticulous/',
      Facebook: 'https://www.facebook.com/meeticulousapp',
    };
    Object.keys(want).forEach((name) => {
      const link = screen.getByLabelText(name);
      expect(link.getAttribute('href')).toBe(want[name]);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    });
    expect(screen.queryByLabelText('WhatsApp')).toBeNull();
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  test('Back to top is hidden on desktop', () => {
    renderFooter();
    expect(screen.getByRole('button', { name: /Back to top/ }).className).toContain('lg:hidden');
  });

  test('minimal variant keeps brand + legal bar but drops CTA, columns, socials', () => {
    render(<MemoryRouter><Footer variant="minimal" /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Meeticulous' })).toBeTruthy();
    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect([...legal.querySelectorAll('a')].map((a) => a.getAttribute('href')))
      .toEqual(['/terms', '/privacy', '/refund', '/guest-terms', '/host-agreement', '/host-fees']);
    expect(screen.queryByRole('link', { name: /Get started for free/i })).toBeNull();
    expect(screen.queryByLabelText('Instagram')).toBeNull();
  });
  test('compact variant (host pages): sign-up strip, icon cards, one line of guest links, no columns', () => {
    const { container } = render(<MemoryRouter><Footer variant="compact" /></MemoryRouter>);
    ['Secure payment', 'Refund rules', 'Booking help'].forEach((t) => expect(screen.getByText(t)).toBeTruthy());
    // Each page is linked once: the cards never repeat the line below them.
    ['/refund', '/guest-terms', '/help'].forEach((h) => expect(container.querySelectorAll(`a[href="${h}"]`)).toHaveLength(1));
    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect([...legal.querySelectorAll('a')].map((a) => a.getAttribute('href')))
      .toEqual(['/privacy', '/terms', '/refund', '/guest-terms', '/help']);
    // Guests never see host-only documents here.
    expect(container.querySelector('a[href="/host-agreement"]')).toBeNull();
    expect(container.querySelector('a[href="/host-fees"]')).toBeNull();
    expect(screen.queryByRole('link', { name: /Get started for free/i })).toBeNull();
    expect(screen.getByRole('link', { name: /Create your own booking page/ }).getAttribute('href')).toBe('/become-a-host');
    expect(screen.queryByRole('navigation', { name: 'Features' })).toBeNull();
    expect(screen.getByText(/Operated and Hand crafted by the humans of Rajmudra Media LLP/)).toBeTruthy();
  });

  test('compact strip takes the host colour with readable text, and maroon without one', () => {
    const strip = (hostColor) => {
      const { unmount } = render(<MemoryRouter><Footer variant="compact" hostColor={hostColor} /></MemoryRouter>);
      const { style } = screen.getByRole('contentinfo');
      const out = [style.getPropertyValue('--strip'), style.getPropertyValue('--strip-on')];
      unmount();
      return out;
    };
    expect(strip('#1D4ED8')).toEqual(['#1D4ED8', '#ffffff']);
    expect(strip('#FDE047')).toEqual(['#FDE047', '#111827']); // pale colour: dark text
    expect(strip(undefined)).toEqual([DEFAULT_THEME_COLOR, '#ffffff']);
    expect(strip('red;}')).toEqual([DEFAULT_THEME_COLOR, '#ffffff']);
  });

  test.each([...new Set([...FREE_COLORS, ...CREATOR_COLORS, ...STUDIO_COLORS].map((x) => x.hex))])(
    'every footer text reads on %s, a colour hosts can pick',
    (hex) => {
      const { light, ink } = themeTint(hex);
      const pairs = { strip: [hex, getContrastColor(hex)], icon: [ink, '#FFFFFF'], linkHover: [ink, light], text: ['#2B0A14', light], credit: ['#6B524F', light] };
      Object.entries(pairs).forEach(([name, [a, b]]) => expect(getContrastRatio(a, b), name).toBeGreaterThanOrEqual(4.5));
    },
  );

  test('compact variant leaves room for a pinned price bar only when asked', () => {
    const { container, unmount } = render(<MemoryRouter><Footer variant="compact" stickyBar /></MemoryRouter>);
    expect(container.querySelector('footer').className).toContain('pb-[calc(6rem+env(safe-area-inset-bottom))]');
    unmount();
    const r = render(<MemoryRouter><Footer variant="compact" /></MemoryRouter>);
    expect(r.container.querySelector('footer').className).not.toContain('6rem');
  });
});
