import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SetmoreAlternative, { FAQ } from '../compare/SetmoreAlternative';
import { COMPETITORS, COMPETITOR_LIST, NOT_YET, SELL_MORE, STRIPE_INDIA } from '../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, PRO_COMMISSION_PCT, STARTER_COMMISSION_PCT } from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';

vi.mock('../../hooks/useUtm', () => ({ default: () => ({}) }));
vi.mock('../../services/analytics', () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: 'LP_VIEWED' },
}));

const S = COMPETITORS.setmore;
const words = (s) => s.trim().split(/\s+/).length;
const renderPage = () => render(<MemoryRouter><SetmoreAlternative /></MemoryRouter>);

describe('SetmoreAlternative (/compare/setmore-alternative)', () => {
  it('has exactly one h1 and a modest DOM', () => {
    const { container } = renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelectorAll('*').length).toBeLessThan(1200);
  });

  // Founder call 2026-12-23: the redesign puts "Start free" back on this page.
  it('offers Start free beside the comparison link in the hero', () => {
    renderPage();
    expect(screen.getAllByRole('link', { name: /^start free/i })[0].getAttribute('href')).toBe('/become-a-host');
    expect(screen.getByRole('link', { name: /see the side-by-side/i }).getAttribute('href')).toBe('#side-by-side');
  });

  it("shows Setmore's paidFrom and Pro's monthly price in the table", () => {
    renderPage();
    const table = screen.getByRole('table', { name: /meeticulous compared with setmore/i });
    expect(table.textContent).toContain(S.paidFrom);
    expect(table.textContent).toContain(`₹${PREMIUM_PLAN.monthly}`);
    expect(table.querySelector('caption')).toBeTruthy();
  });

  it('groups all nine rows in one table, each group with its own column names', () => {
    renderPage();
    const table = screen.getByRole('table', { name: /meeticulous compared with setmore/i });
    const groups = within(table).getAllByRole('rowgroup');
    const labels = (g) => [...g.querySelectorAll('th[scope="row"]')].map((th) => th.textContent);
    expect(groups.map((g) => g.querySelector('th').textContent)).toEqual(['Plans and price', 'Payments', 'Reminders']);
    expect(groups.map(labels)).toEqual([
      ['Free plan', 'Paid plan from', 'Billing currency', 'Commission on appointments', 'Users on the free plan'],
      ['Taking payments', 'UPI at booking'],
      ['WhatsApp reminders', 'SMS reminders'],
    ]);
    groups.forEach((g) => {
      expect(within(g).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Meeticulous', 'Setmore']);
    });
    // Yes, No and Not listed are always words, never just an icon or a colour.
    const cells = (label) => within(within(table).getByRole('rowheader', { name: label }).closest('tr')).getAllByRole('cell').map((td) => td.lastElementChild.textContent);
    expect(cells('UPI at booking')).toEqual(['Yes', 'No']);
    expect(cells('WhatsApp reminders')[1]).toBe('Not listed');
  });

  it("shows what's different in four picture rows, with our costs and limits drawn in", () => {
    renderPage();
    const section = screen.getByRole('region', { name: /what.s different for indian businesses/i });
    expect(within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'UPI at checkout, on both plans', 'No gateway account to set up', 'Rupee pricing, GST included', 'WhatsApp reminders',
    ]);
    const [checkout, payout, pricing, reminder] = within(section).getAllByRole('img').map((el) => `${el.getAttribute('aria-label')} ${el.textContent}`);
    expect(checkout).toContain('₹10 Platform Fee');
    // Shown in the card and in its label. Withholding amounts are asserted elsewhere, never here.
    expect(payout.match(/Indicative\. PAN on file, not GST-registered\./g)).toHaveLength(2);
    expect(payout).toContain(`Commission, ${STARTER_COMMISSION_PCT}%`);
    [`${STARTER_COMMISSION_PCT}% commission`, `${PRO_COMMISSION_PCT}% commission`, `₹${PREMIUM_PLAN.monthly}`].forEach((text) => expect(pricing).toContain(text));
    expect(reminder).toMatch(/first 14 days.*then email/i);
    expect(section.textContent).toContain('What it costs, in full: clients pay a flat ₹10 Platform Fee');
    const href = (name) => within(section).getByRole('link', { name }).getAttribute('href');
    expect([href(/how payments work/i), href(/see pricing/i), href(/host fees page/i)]).toEqual(['/features/payments', '/pricing', '/host-fees']);
  });

  it('recommends Setmore fairly, in its own words from the data file', () => {
    renderPage();
    const section = screen.getByRole('region', { name: /when is setmore the better choice/i });
    expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(3);
    [S.paidFrom, 'no team seats', `${NOT_YET} Here’s when Setmore is the better fit.`].forEach((text) => expect(section.textContent).toContain(text));
    // The mascot is decoration only.
    expect(within(section).queryByRole('img')).toBeNull();
  });

  it('explains switching as an ordered list of three steps, each with a labelled picture', () => {
    renderPage();
    const section = screen.getByRole('region', { name: /how do i switch from setmore/i });
    const steps = within(within(section).getByRole('list')).getAllByRole('listitem');
    expect(steps.map((li) => within(li).getByRole('heading', { level: 3 }).textContent)).toEqual([
      'Sign in with Google or LinkedIn', 'Add your services and availability', 'Share your link',
    ]);
    steps.forEach((li) => expect(within(li).getByRole('img').getAttribute('aria-label')).toBeTruthy());
    expect(within(steps[0]).getByRole('img').getAttribute('aria-label')).toMatch(/continue with google and continue with linkedin/i);
  });

  it('renders one <details> per FAQ entry, each answer 40-80 words', () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('#faq details')).toHaveLength(FAQ.length);
    // A shared name makes the browser keep one answer open at a time, as on every compare page.
    container.querySelectorAll('#faq details').forEach((d) => expect(d.getAttribute('name')).toBe('faq'));
    FAQ.forEach((f) => {
      expect(words(f.a)).toBeGreaterThanOrEqual(40);
      expect(words(f.a)).toBeLessThanOrEqual(80);
    });
  });

  it('shows every question and answer exactly as the structured data has them, all closed at first', () => {
    const { container } = renderPage();
    const items = [...container.querySelectorAll('#faq details')];
    expect(items.map((d) => ({ q: d.querySelector('summary').textContent, a: d.querySelector('p').textContent }))).toEqual(FAQ);
    items.forEach((d) => expect(d.open).toBe(false));
    const section = screen.getByRole('region', { name: 'Setmore alternative: your questions' });
    expect(within(section).getByRole('link', { name: /every booking tool we compare/i }).getAttribute('href')).toBe('/compare');
  });

  it('keeps the short answer short: a one-line verdict + 3 reasons per side', () => {
    const { container } = renderPage();
    const p = container.querySelector('#short-answer p');
    expect(words(p.textContent)).toBeLessThanOrEqual(35);
    container.querySelectorAll('#short-answer ul').forEach((ul) => expect(ul.querySelectorAll('li')).toHaveLength(3));
  });

  it('gives both tools a fair short answer and links on to the plans', () => {
    const { container } = renderPage();
    const intro = within(container.querySelector('#short-answer'));
    expect(container.querySelectorAll('#short-answer ul')).toHaveLength(2);
    expect(intro.getByRole('heading', { level: 3, name: /pick setmore if/i })).toBeTruthy();
    expect(intro.getByRole('heading', { level: 3, name: /pick meeticulous if/i })).toBeTruthy();
    expect(intro.getByRole('link', { name: /see which plan fits you/i }).getAttribute('href')).toBe('#free-plans');
    expect(container.querySelector('#free-plans')).toBeTruthy();
  });

  it('shows the trademark / not-affiliated line and the source link', () => {
    renderPage();
    expect(screen.getByText(/isn.t affiliated with Setmore/i)).toBeTruthy();
    const src = screen.getByRole('link', { name: /setmore.s pricing page/i });
    expect(src.getAttribute('href')).toBe(S.source);
    expect(src.getAttribute('rel')).toContain('nofollow');
  });

  it('starts the payment picker on UPI and switches honestly to Setmore for international cards', () => {
    renderPage();
    const picker = screen.getByRole('group', { name: /how do your clients pay/i });
    const shown = () => picker.querySelector('[aria-live] > [aria-hidden="false"]').textContent;
    expect(within(picker).getByRole('radio', { name: /^upi$/i }).checked).toBe(true);
    expect(shown()).toContain('Meeticulous fits');
    fireEvent.click(within(picker).getByRole('radio', { name: /international card/i }));
    expect(shown()).toContain('Setmore works fine');
  });

  it('sets the two free plans side by side, after the switching steps, with our costs in full', () => {
    renderPage();
    const section = screen.getByRole('region', { name: /what do the free plans include/i });
    const steps = screen.getByRole('region', { name: /how do i switch from setmore/i });
    expect(steps.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const [ours, theirs] = within(section).getAllByRole('heading', { level: 3 }).map((h) => h.parentElement);
    expect([ours, theirs].map((c) => c.querySelector('h3').textContent)).toEqual(['Meeticulous', 'Setmore']);
    expect(within(ours).getByRole('link', { name: /^start free$/i }).getAttribute('href')).toBe('/become-a-host');
    expect(within(theirs).queryByRole('link')).toBeNull();
    // Withholding amounts are asserted elsewhere, never here.
    [`${STARTER_COMMISSION_PCT}%, payment charge and tax included`, '₹10 Platform Fee', 'payment charge', 'TDS', 'TCS'].forEach((text) => expect(ours.textContent).toContain(text));
  });

  it("lists Setmore's payment tools for both of its plans", () => {
    renderPage();
    expect(screen.getByText(`Payment tools on its pricing page: ${S.payments}, on Free and Pro.`)).toBeTruthy();
    expect(document.body.textContent).not.toContain('plan not specified');
  });

  it('moves the fit badge on both plan cards with the picker', () => {
    renderPage();
    const section = screen.getByRole('region', { name: /what do the free plans include/i });
    const cards = within(section).getAllByRole('heading', { level: 3 }).map((h) => within(h.parentElement));
    const pick = (name) => fireEvent.click(within(section).getByRole('radio', { name }));
    expect(cards[0].getByText('Fits')).toBeTruthy();
    expect(cards[1].getByText('No UPI listed')).toBeTruthy();
    pick(/indian card/i);
    cards.forEach((c) => expect(c.getByText('Works')).toBeTruthy());
    pick(/international card/i);
    expect(cards[0].getByText('Built for India')).toBeTruthy();
    expect(cards[1].getByText('Fits')).toBeTruthy();
  });

  it('quotes three real hosts word for word, with no ratings, and falls back to initials without a photo', () => {
    renderPage();
    const section = screen.getByRole('region', { name: /^what hosts say$/i });
    const cards = within(section).getAllByRole('listitem');
    expect(cards.map((li) => li.querySelector('figcaption img').getAttribute('src'))).toEqual(
      ['pranav-kadoo', 'vishal-chaware', 'mukesh-tidke'].map((f) => `/images/testimonials/${f}.webp`),
    );
    cards.forEach((li) => {
      const host = TESTIMONIALS.find((t) => t.avatar === li.querySelector('img').getAttribute('src'));
      expect(li.querySelector('blockquote').textContent).toBe(`\u201c${host.quote}\u201d`);
      expect(li.querySelector('figcaption').textContent).toBe(`${host.name}${host.role}`);
    });
    expect(section.textContent).not.toMatch(/\u2605|\d\/5|out of 5|reviews?\b|rating/i);
    fireEvent.error(cards[0].querySelector('img'));
    expect(cards[0].querySelector('img')).toBeNull();
    expect(cards[0].querySelector('figcaption').textContent).toBe('PKAr. Pranav KadooArchitect');
  });

  it('answers "Setmore alternatives": compares every tool we cover, UPI first, and links to each', () => {
    renderPage();
    const section = screen.getByRole('region', { name: 'What are the best Setmore alternatives in India?' });
    const rows = within(section).getAllByRole('row').slice(1);
    const others = COMPETITOR_LIST.filter((c) => c.key !== 'setmore');
    expect(rows).toHaveLength(others.length + 1);
    expect(rows[0].textContent).toContain('Meeticulous');
    others.forEach((c) => {
      const link = within(section).getByRole('link', { name: `${c.name} vs Meeticulous` });
      expect(link.getAttribute('href')).toBe(c.path);
      const text = link.closest('tr').textContent;
      if (c.upi === true) expect(text).toContain('Yes');
      if (c.upi == null) expect(text).toContain('Not listed');
      if (typeof c.upi === 'string') expect(text).toContain(c.upi);
    });
    // Tools that take UPI come before the ones that don't, or don't say.
    const takesUpi = rows.map((r) => !/^(No|Not listed)$/.test(r.querySelector('td').textContent.replace('UPI at booking', '')));
    expect(takesUpi.lastIndexOf(true)).toBeLessThan(takesUpi.indexOf(false));
    // The answer names only tools whose facts back it up.
    COMPETITOR_LIST.filter((c) => c.upi === true).forEach((c) => expect(section.querySelector('p').textContent).toContain(c.name));
    // Never point an Indian host at Stripe without saying new accounts are invite-only.
    expect(section.querySelector('p').textContent).toContain(STRIPE_INDIA);
    expect(within(section).getByRole('link', { name: 'All booking tool comparisons' }).getAttribute('href')).toBe('/compare');
  });

  it("links the SMS claim to Setmore's own policy page", () => {
    renderPage();
    const link = screen.getByRole('link', { name: /setmore’s sms policy/i });
    expect(link.getAttribute('href')).toBe(S.smsSource);
    expect(S.smsSource).toMatch(/^https:\/\/support\.setmore\.com\//);
  });

  it('says plainly that clients cannot be imported', () => {
    const { a } = FAQ.find((f) => /bring my clients/i.test(f.q));
    expect(a).toContain('no client import');
  });

  it('closes the page with one call to action, after everything else', () => {
    const { container } = renderPage();
    const section = screen.getByRole('region', { name: 'Your clients already pay by UPI. Let them book that way too.' });
    expect([...container.querySelectorAll('section')].at(-1)).toBe(section);
    expect(section.textContent).toContain(`Start on the free ${FREE_PLAN.name} plan and share your booking link.`);
    const links = within(section).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['Start free', '/become-a-host']]);
    expect(section.querySelector('input')).toBeNull();
  });

  it("says wherever it matters that Setmore's SMS reminders don't reach Indian numbers", () => {
    const { container } = renderPage();
    const row = within(screen.getByRole('region', { name: /side by side/i })).getByRole('rowheader', { name: 'SMS reminders' }).closest('tr');
    expect(row.textContent).toMatch(/not to Indian numbers/);
    expect(container.querySelector('#free-plans').textContent).toContain(`SMS reminders: ${S.sms}.`);
    const better = screen.getByRole('region', { name: /when is setmore the better choice/i });
    expect(within(better).getByRole('heading', { level: 3, name: 'SMS reminders outside India' })).toBeTruthy();
    expect(better.textContent).toContain("It can't text Indian numbers");
    expect(FAQ.find((f) => /whatsapp reminders/i.test(f.q)).a).toContain("those texts don't reach Indian numbers");
    // Never offered as a reason to pick Setmore in the short answer.
    expect(container.querySelector('#short-answer').textContent).not.toMatch(/sms/i);
  });

  it('carries the shared lines on selling more and on Stripe in India', () => {
    const { container } = renderPage();
    expect(container.querySelector('#short-answer').textContent).toContain(SELL_MORE);
    expect(screen.getByRole('region', { name: /what.s different for indian businesses/i }).textContent).toContain(STRIPE_INDIA);
  });
});
