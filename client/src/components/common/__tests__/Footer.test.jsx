import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from '../Footer';

afterEach(cleanup);

const renderFooter = () => render(<MemoryRouter><Footer /></MemoryRouter>);
const href = (name) => screen.getByRole('link', { name }).getAttribute('href');

describe('<Footer>', () => {
  test('seven single-purpose columns, no logo column', () => {
    renderFooter();
    expect(screen.queryByRole('button', { name: 'Meeticulous' })).toBeNull();
    expect(screen.getByText(/All rights reserved/i)).toBeTruthy();
    ['Features', 'For hosts', 'Explore', 'Resources', 'Company', 'Help & contact', 'Legal'].forEach((name) => {
      expect(screen.getByRole('navigation', { name })).toBeTruthy();
    });
    expect(href('About')).toBe('/about');
    // Pricing sits with the other "for hosts" pages, not in Features.
    expect(screen.getByRole('navigation', { name: 'Features' }).querySelector('a[href="/pricing"]')).toBeNull();
    expect(screen.getByRole('navigation', { name: 'For hosts' }).querySelector('a[href="/pricing"]')).toBeTruthy();
    // At most 10 links per column (founder rule).
    screen.getAllByRole('navigation').forEach((n) => expect(n.querySelectorAll('ul > li').length).toBeLessThanOrEqual(10));
  });

  test('opens on the big "Get started for free" CTA, with no keyword marquee', () => {
    const { container } = renderFooter();
    expect(screen.getByRole('link', { name: /Get started for free/i }).getAttribute('href')).toBe('/become-a-host');
    expect(container.querySelector('.ft-marquee')).toBeNull();
  });

  test('links the pages no menu reached before', () => {
    renderFooter();
    expect(href('Services')).toBe('/explore/services');
    expect(href('By profession')).toBe('/services');
    expect(href('Industries')).toBe('/solutions');
    expect(href('Curated lists')).toBe('/lists');
    expect(href('Tools')).toBe('/tools');
    expect(href('Glossary')).toBe('/glossary');
    expect(href('Meeticulous in numbers')).toBe('/stats');
    expect(href('Booking software guide')).toBe('/appointment-booking-software');
    expect(href('Enterprise')).toBe('/enterprise');
    expect(href('Support')).toBe('/support');
    // /compare is the hub that carries links to every /compare/* page.
    expect(href('Compare tools')).toBe('/compare');
  });

  test('Resources opens with Community, Blog, Tools', () => {
    renderFooter();
    const links = [...screen.getByRole('navigation', { name: 'Resources' }).querySelectorAll('a')].map((a) => a.textContent);
    expect(links.slice(0, 3)).toEqual(['Community', 'Blog', 'Tools']);
  });

  test('badges only on Courses, Products (New) and Careers (Hiring)', () => {
    renderFooter();
    expect(screen.getAllByText('New')).toHaveLength(2);
    expect(screen.getAllByText('Hiring')).toHaveLength(1);
    const explore = screen.getByRole('navigation', { name: 'Explore' });
    ['Courses', 'Products'].forEach((t) => {
      const li = [...explore.querySelectorAll('li')].find((x) => x.querySelector('a')?.textContent === t);
      expect(li.textContent).toBe(`${t}New`);
    });
  });

  test('Legal column: legal links; bar: © left, socials middle, operator credit right', () => {
    renderFooter();
    const legal = screen.getByRole('navigation', { name: 'Legal' });
    expect([...legal.querySelectorAll('a')].map((a) => a.getAttribute('href')))
      .toEqual(['/terms', '/privacy', '/refund', '/guest-terms', '/host-agreement', '/host-fees']);
    // Company ownership line — required by the Google OAuth verification checklist.
    expect(screen.getByText('Operated and Hand crafted by the humans of Rajmudra Media LLP')).toBeTruthy();
    // No tagline under the logo any more.
    expect(screen.queryByText(/The calm way to sell your time/)).toBeNull();
  });

  test('Back to top is hidden on desktop', () => {
    renderFooter();
    expect(screen.getByRole('button', { name: /Back to top/ }).className).toContain('lg:hidden');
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
    const head = (name) => screen.getByRole('navigation', { name }).querySelector('button');
    const list = (name) => screen.getByRole('navigation', { name }).querySelector('button + div');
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

  test('Help & contact: help links, then email, WhatsApp, Nagpur address, Razorpay line', () => {
    renderFooter();
    const col = screen.getByRole('navigation', { name: 'Help & contact' });
    expect(col.querySelector('a[href="/help"]')).toBeTruthy();
    expect(col.querySelector('a[href="/support"]')).toBeTruthy();
    expect(col.querySelector('a[href="mailto:team@meeticulous.com"]').textContent).toBe('team@meeticulous.com');
    const wa = [...col.querySelectorAll('a')].find((a) => /WhatsApp us/.test(a.textContent));
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(wa.getAttribute('rel')).toContain('noopener');
    expect(col.querySelector('address').textContent).toMatch(/Nagpur 440022/);
    expect(col.textContent).toContain('Payments secured by Razorpay');
  });

  test('column headings drop the 44px phone tap height from tablet up', () => {
    renderFooter();
    const head = screen.getByRole('navigation', { name: 'Features' }).querySelector('button');
    expect(head.className).toContain('min-h-[44px]');
    expect(head.className).toContain('sm:min-h-0');
  });

  test('copyright year is the current year', () => {
    renderFooter();
    expect(screen.getByText(new RegExp(`© ${new Date().getFullYear()} Meeticulous`))).toBeTruthy();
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
      expect(link.tagName).toBe('A');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('href')).toBe(want[name]);
    });
    expect(screen.queryByLabelText('WhatsApp')).toBeNull();
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  test('closes on the doodle wordmark, cut at the bottom', () => {
    const { container } = renderFooter();
    const glyphs = [...container.querySelectorAll('.ft-name .dw-word .dw-glyph')];
    expect(glyphs.map((g) => g.textContent).join('')).toBe('Meeticulous');
    glyphs.forEach((g) => expect(g.getAttribute('aria-hidden')).toBe('true'));
    expect(container.querySelectorAll('.dw-word button[aria-label]')).toHaveLength(4);
  });

  test('minimal variant keeps brand + legal bar but drops CTA, columns, socials', () => {
    const { container } = render(<MemoryRouter><Footer variant="minimal" /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Meeticulous' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Legal' })).toBeTruthy();
    expect(screen.getByText('Operated and Hand crafted by the humans of Rajmudra Media LLP')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms');
    expect(screen.queryByRole('link', { name: /Get started for free/i })).toBeNull();
    expect(screen.queryByRole('link', { name: 'About' })).toBeNull();
    expect(screen.queryByLabelText('Instagram')).toBeNull();
    expect(container.querySelector('.ft-name')).toBeNull();
  });
});
