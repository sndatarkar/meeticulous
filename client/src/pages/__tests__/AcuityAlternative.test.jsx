import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AcuityAlternative, { FAQ, ACUITY_PRICE } from '../compare/AcuityAlternative';
import { COMPETITORS, NOT_YET, SELL_MORE, STRIPE_INDIA } from '../../data/competitors';
import { TESTIMONIALS } from '../../data/testimonials';
import { FREE_PLAN, PREMIUM_PLAN, PRO_COMMISSION_PCT, STARTER_COMMISSION_PCT } from '../../data/plans';

vi.mock('../../services/analytics', () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: 'LP_VIEWED' },
}));

const ACU = COMPETITORS.acuity;
const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const renderPage = () => render(<MemoryRouter><AcuityAlternative /></MemoryRouter>);

describe('AcuityAlternative (/compare/acuity-alternative)', () => {
  it('renders exactly one h1 and links to the comparison', () => {
    renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /see the comparison/i }).getAttribute('href')).toBe('#side-by-side');
  });

  it('keeps the plan facts and every Acuity payment method in the hero', () => {
    const { container } = renderPage();
    const hero = container.querySelector('h1').closest('section');
    [
      `Meeticulous ${FREE_PLAN.name} is free (${STARTER_COMMISSION_PCT}% per paid booking)`,
      `Meeticulous ${PREMIUM_PLAN.name} is ${inr(PREMIUM_PLAN.monthly)} a month with ${PRO_COMMISSION_PCT}% commission`,
      `starts at $${ACUITY_PRICE.yearlyPerMonth} a month, billed yearly in USD`,
      'No UPI',
      ACU.currency,
    ].forEach((text) => expect(hero.textContent).toContain(text));
    const rival = within(hero.querySelector('[data-rival="acuity"]'));
    ACU.payments.split(', ').forEach((method) => expect(rival.getByText(method)).toBeTruthy());
  });

  it('gives three reasons for each side in the short answer', () => {
    const { container } = renderPage();
    const section = within(container.querySelector('#short-answer'));
    [
      [`Pick ${ACU.name} if…`, ['Clients pay by US card, PayPal or Venmo', 'You want SMS reminders', 'Paying in USD suits you']],
      ['Pick Meeticulous if…', ['Clients pay by UPI', 'You want a free plan to start', SELL_MORE]],
    ].forEach(([title, reasons]) => {
      const card = section.getByRole('heading', { level: 3, name: title }).parentElement;
      expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual(reasons);
    });
  });

  it('says what Meeticulous does not do yet and that Stripe is invite-only in India', () => {
    const { container } = renderPage();
    expect(container.textContent).toContain(NOT_YET);
    expect(container.textContent).toContain(STRIPE_INDIA);
  });

  it('has four sign-up CTAs: hero, after the cost, beside the switch steps, in the closing panel', () => {
    renderPage();
    const ctas = screen.getAllByRole('link', { name: 'Start free' });
    expect(ctas).toHaveLength(4);
    ctas.forEach((a) => expect(a.getAttribute('href')).toBe('/become-a-host'));
  });

  it('closes with one button and the free plan facts, between the FAQ and the related comparisons', () => {
    const { container } = renderPage();
    const panel = container.querySelector('#get-started');
    expect(within(panel).getByRole('heading', { level: 2, name: 'Ready to take bookings in rupees?' })).toBeTruthy();
    expect(within(panel).getAllByRole('link')).toHaveLength(1);
    expect(panel.textContent).toContain(`Meeticulous ${FREE_PLAN.name} is free, with a ${STARTER_COMMISSION_PCT}% commission on each paid booking.`);
    expect(panel.previousElementSibling.id).toBe('faq');
    expect(panel.nextElementSibling.getAttribute('aria-labelledby')).toBe('related-title');
  });

  it("uses Acuity's colours on Acuity's side only", () => {
    const { container } = renderPage();
    const rival = [...container.querySelectorAll('[data-rival="acuity"]')];
    expect(rival.length).toBeGreaterThan(0);
    rival.forEach((el) => expect(el.querySelector('a[href="/become-a-host"]')).toBeNull());
    container.querySelectorAll('[class*="--rival-"]').forEach((el) => expect(el.closest('[data-rival]')).not.toBeNull());
  });

  it("shows Acuity's paidFrom and Pro's monthly price in the table", () => {
    renderPage();
    const table = screen.getByRole('table');
    expect(within(table).getByText(ACU.paidFrom)).toBeTruthy();
    expect(within(table).getByText(new RegExp(inr(PREMIUM_PLAN.monthly)))).toBeTruthy();
    // null fields render "Not listed", never "No".
    expect(within(table).getAllByText('Not listed').length).toBeGreaterThan(0);
  });

  it('keeps nine table rows of one label and two answers, Acuity first', () => {
    renderPage();
    const [header, ...rows] = within(screen.getByRole('table')).getAllByRole('row');
    expect(within(header).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Feature', ACU.name, 'Meeticulous']);
    expect(rows).toHaveLength(9);
    rows.forEach((row) => {
      expect(row.children).toHaveLength(3); // the gap between the columns is not a cell
      expect(within(row).getAllByRole('rowheader')).toHaveLength(1);
      const [theirs, ours] = within(row).getAllByRole('cell');
      expect(theirs.dataset.rival).toBe('acuity');
      expect(ours.dataset.rival).toBeUndefined();
    });
  });

  // `display` changes on a phone drop the native table semantics, so the attributes must stay.
  it('names the table and sets its roles explicitly', () => {
    renderPage();
    const table = screen.getByRole('table', { name: /Acuity Scheduling compared with Meeticulous/ });
    expect(table.querySelector('caption')).not.toBeNull();
    [['table', 'table'], ['thead, tbody', 'rowgroup'], ['tr', 'row'], ['thead th', 'columnheader'], ['tbody th', 'rowheader'], ['td', 'cell']].forEach(([selector, role]) => {
      const els = [...table.parentElement.querySelectorAll(selector)];
      expect(els.length).toBeGreaterThan(0);
      els.forEach((el) => expect(el.getAttribute('role')).toBe(role));
    });
  });

  it('keeps the four differences, three Acuity wins and three switch steps', () => {
    const { container } = renderPage();
    const titles = (id) => [...container.querySelector(`#${id}`).closest('section').querySelectorAll('h3')].map((h) => h.textContent);
    expect(titles('different-title')).toEqual(['A free plan to start on', 'UPI at booking, no gateway account needed', 'Rupee prices, GST included', 'WhatsApp reminders']);
    expect(titles('better-title')).toHaveLength(3);
    expect(titles('switch-title')).toEqual(['Sign in with Google', 'Add your services and availability', 'Share your link']);
  });

  it('works out the example commission from the plan data', () => {
    const { container } = renderPage();
    const section = container.querySelector('#different-title').closest('section');
    expect(section.textContent).toContain(`One ₹250 booking₹${((250 * STARTER_COMMISSION_PCT) / 100).toFixed(2)}`);
  });

  it('names the product on every price card and marks Acuity\'s own', () => {
    const { container } = renderPage();
    const cards = [...container.querySelectorAll('#first-year h3')];
    expect(cards.map((h) => h.textContent)).toEqual([`${ACU.name} ${ACUITY_PRICE.plan}`, `Meeticulous ${FREE_PLAN.name}`, `Meeticulous ${PREMIUM_PLAN.name}`]);
    expect(cards.map((h) => h.closest('li').dataset.rival)).toEqual(['acuity', undefined, undefined]);
  });

  it('lists the intended plan features on the price cards', () => {
    const { container } = renderPage();
    const facts = [...container.querySelectorAll('#first-year li ul')].map((ul) => [...ul.children].map((li) => li.textContent));
    expect(facts).toEqual([
      ['Commission: none', 'Payments through Stripe, Square, PayPal and Venmo'],
      ['Unlimited paid services & bookings', 'Booking page + UPI payments', '24-hour and 1-hour reminders', 'WhatsApp reminders for your first 14 days of bookings'],
      ['WhatsApp reminders on every booking', 'Guests reschedule themselves + reschedule alerts', 'Client CRM: every client, full history & export', 'Day-21 rebook automation', 'Creator Intelligence: forecast, win-back, audience & demand', 'Booking caps per day, week and guest'],
    ]);
  });

  it('splits the shared reminder times into one label per WhatsApp message', () => {
    renderPage();
    ['24 hours before', '1 hour before'].forEach((label) => expect(screen.getByText(label)).toBeTruthy());
  });

  // His "0% commission" line contradicts the Starter commission stated on this page.
  it("shows three real host quotes word for word, and not Arjun's", () => {
    const { container } = renderPage();
    const quotes = within(screen.getByRole('group', { name: 'Host quotes' })).getAllByRole('listitem');
    expect(quotes).toHaveLength(3);
    ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh'].forEach((name, i) => {
      const t = TESTIMONIALS.find((x) => x.name === name);
      expect(quotes[i].querySelector('blockquote').textContent).toBe(`“${t.quote}”`);
      expect(within(quotes[i]).getByText(t.name)).toBeTruthy();
      expect(within(quotes[i]).getByText(t.role)).toBeTruthy();
    });
    const arjun = TESTIMONIALS.find((x) => x.name === 'Arjun Ravikumar');
    expect(container.textContent).not.toContain(arjun.quote);
    expect(container.textContent).not.toContain(arjun.name);
  });

  it('moves through the quotes with next, previous and the dots, and announces each', () => {
    renderPage();
    const group = within(screen.getByRole('group', { name: 'Host quotes' }));
    const expectCurrent = (n, name) => {
      const current = group.getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'true');
      expect(current).toHaveLength(1);
      expect(within(current[0]).getByText(name)).toBeTruthy();
      expect(group.getByText(new RegExp(`^Quote ${n} of 3: ${name}`)).getAttribute('aria-live')).toBe('polite');
    };
    const click = (name) => fireEvent.click(group.getByRole('button', { name }));
    expectCurrent(1, 'Vishal Chaware');
    click('Next quote');
    expectCurrent(2, 'Ar. Pranav Kadoo');
    click('Previous quote');
    click('Previous quote'); // wraps round
    expectCurrent(3, 'Happy Singh');
    click('Next quote');
    expectCurrent(1, 'Vishal Chaware');
    click(/Show quote 2 of 3/);
    expectCurrent(2, 'Ar. Pranav Kadoo');
  });

  it('centres the quote when only one picked host is left in the data', async () => {
    vi.resetModules();
    vi.doMock('../../data/testimonials', () => ({ TESTIMONIALS: TESTIMONIALS.filter((t) => t.name === 'Happy Singh') }));
    try {
      const { MemoryRouter: Router } = await import('react-router-dom');
      const { default: Page } = await import('../compare/AcuityAlternative');
      const { container } = render(<Router><Page /></Router>);
      expect(container.querySelectorAll('[aria-roledescription="carousel"] li[aria-current="true"]')).toHaveLength(1);
    } finally {
      vi.doUnmock('../../data/testimonials');
      vi.resetModules();
    }
  });

  it('drops the quotes section when none of the picked hosts is in the data any more', async () => {
    vi.resetModules();
    vi.doMock('../../data/testimonials', () => ({ TESTIMONIALS: [] }));
    try {
      const { MemoryRouter: Router } = await import('react-router-dom'); // same fresh copy the page gets
      const { default: Page } = await import('../compare/AcuityAlternative');
      const { container } = render(<Router><Page /></Router>);
      expect(container.querySelector('#quotes-title')).toBeNull();
      expect(container.querySelector('#faq')).not.toBeNull();
    } finally {
      vi.doUnmock('../../data/testimonials');
      vi.resetModules();
    }
  });

  it('renders every FAQ question once, from the same array as the JSON-LD', () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('#faq details')).toHaveLength(FAQ.length);
    const faq = within(container.querySelector('#faq'));
    FAQ.forEach((f) => {
      expect(faq.getByRole('heading', { level: 3, name: f.q })).toBeTruthy();
      expect(faq.getByText(f.a)).toBeTruthy();
    });
  });

  it('links to the set-up guide once, beside the questions', () => {
    const { container } = renderPage();
    const links = container.querySelectorAll('a[href="/blog/get-started-with-meeticulous"]');
    expect(links).toHaveLength(1);
    expect(links[0].closest('#faq')).not.toBeNull();
  });

  it('shows the trademark / not-affiliated line', () => {
    renderPage();
    expect(screen.getByText(/isn.t affiliated with Acuity Scheduling/i)).toBeTruthy();
  });

  it('parses Acuity pricing from competitors.js and toggles the first-year math', () => {
    expect(Number.isFinite(ACUITY_PRICE.yearlyPerMonth)).toBe(true);
    expect(Number.isFinite(ACUITY_PRICE.monthly)).toBe(true);
    expect(ACUITY_PRICE.plan).toBeTruthy();
    const { yearlyPerMonth: yr, monthly: mo } = ACUITY_PRICE;

    renderPage();
    // Deterministic initial state: yearly.
    expect(screen.getByRole('button', { name: 'Yearly' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(`$${yr} × 12 = $${yr * 12}`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Monthly' }));
    expect(screen.getByText(`$${mo} × 12 = $${mo * 12}`)).toBeTruthy();
    expect(screen.getByText(`${inr(PREMIUM_PLAN.monthly)} × 12 = ${inr(PREMIUM_PLAN.monthly * 12)}`)).toBeTruthy();
  });
});
