import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TidyCalAlternative from '../compare/TidyCalAlternative';
import { COMPETITORS, CHECKED_LABEL, NOT_YET, STRIPE_INDIA } from '../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT,
  STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL, REMINDER_TIMES,
} from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';
import { STARTER_WHATSAPP_DAYS } from '../compare/tidycal/shared';

afterEach(cleanup);
const show = () => render(<MemoryRouter><TidyCalAlternative /></MemoryRouter>);
// "₹199 / month", "one-time" and similar stay on one line with non-breaking characters.
const plain = (s) => s.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-');

describe('/compare/tidycal-alternative', () => {
  it('has one h1, the free sign-up link and a link to the comparison table', () => {
    const { container } = show();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const hero = within(container.querySelector('section[aria-labelledby="page-title"]'));
    expect(hero.getByRole('link', { name: 'Start free' }).getAttribute('href')).toBe('/become-a-host');
    expect(hero.getByRole('link', { name: 'Compare side by side' }).getAttribute('href')).toBe('#comparison');
    expect(container.querySelector('#comparison table')).toBeTruthy();
  });

  it('shows both price summaries from the shared data', () => {
    const { container } = show();
    const text = plain(container.querySelector('dl[aria-labelledby="hero-prices"]').textContent);
    expect(text).toContain(COMPETITORS.tidycal.priceSummary);
    expect(text).toContain(`₹${FREE_PLAN.monthly} on ${FREE_PLAN.name}, ₹${PREMIUM_PLAN.monthly} / month on ${PREMIUM_PLAN.name}`);
  });

  it('hides the decorative tiles from assistive tech and keeps the not-affiliated line', () => {
    const { container } = show();
    const tiles = [...container.querySelectorAll('.tc-tiles')];
    expect(tiles.length).toBeGreaterThan(0);
    tiles.forEach((el) => expect(el.getAttribute('aria-hidden')).toBe('true'));
    expect(container.textContent).toContain('Meeticulous is not affiliated with TidyCal.');
  });

  it('follows the hero with three facts, each figure paired with its label', () => {
    const { container } = show();
    const band = screen.getByRole('region', { name: 'Meeticulous in three facts' });
    expect(band.previousElementSibling).toBe(container.querySelector('section[aria-labelledby="page-title"]'));
    const facts = [...band.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]);
    expect(facts).toEqual([
      [`₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}`, `a year for ${PREMIUM_PLAN.name}, GST included`],
      [`${PRO_COMMISSION_PCT}%`, `Meeticulous commission on appointments, on ${PREMIUM_PLAN.name}`],
      [`${STARTER_WHATSAPP_DAYS} days`, `of WhatsApp reminders on ${FREE_PLAN.name}, from your first booking`],
    ]);
    // The day count is typed once in shared.js; this fails if the plan copy moves away from it.
    expect(FREE_PLAN.features.join(' ')).toContain(`first ${STARTER_WHATSAPP_DAYS} days of bookings`);
  });

  it('gives the short answer as one card per tool, each with its own link', () => {
    show();
    const section = screen.getByRole('region', { name: 'TidyCal or Meeticulous: the short answer' });
    expect(section.previousElementSibling).toBe(screen.getByRole('region', { name: 'Meeticulous in three facts' }));
    const cards = within(section).getAllByRole('heading', { level: 3 }).map((h) => {
      const card = within(h.parentElement);
      return [h.textContent, card.getByRole('link').getAttribute('href')];
    });
    expect(cards).toEqual([
      ['Pick Meeticulous if your clients are in India', '#comparison'],
      [`Pick ${COMPETITORS.tidycal.name} if you would rather pay once`, '#pricing'],
    ]);
  });

  it('keeps all eight facts in a real table, with every figure from the shared data', () => {
    const { container } = show();
    const c = COMPETITORS.tidycal;
    const table = screen.getByRole('table', { name: /Meeticulous and TidyCal compared/ });
    expect(table.closest('section')).toBe(container.querySelector('#comparison'));
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Feature', 'Meeticulous', c.name]);

    // Answer and detail are separate lines; the phone-only product name is aria-hidden.
    const lines = (cell) => [...cell.children].filter((el) => !el.hasAttribute('aria-hidden')).map((el) => plain(el.textContent));
    const rows = within(table).getAllByRole('row').slice(1).map((row) => [
      within(row).getByRole('rowheader').firstElementChild.textContent,
      ...within(row).getAllByRole('cell').map(lines),
    ]);
    const [starter, pro] = [FREE_PLAN.name, PREMIUM_PLAN.name];
    expect(rows.map(([label, ours]) => [label, ...ours])).toEqual([
      ['Free plan', 'Yes', `Unlimited bookings on ${starter}`],
      ['Paid plans', `₹${PREMIUM_PLAN.monthly} / month on ${pro}`, `Or ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')} / year`],
      ['Billing currency', 'INR', 'GST included'],
      ['Commission on appointments', `${STARTER_COMMISSION_PCT}% on ${starter}, ${PRO_COMMISSION_PCT}% on ${pro}`, `Clients also pay a ₹${PLATFORM_FEE_INR} ${PLATFORM_FEE_LABEL} from ₹${PLATFORM_FEE_FLOOR_INR}`],
      ['Booking payments', 'UPI and cards', 'Through Razorpay'],
      ['UPI at booking', 'Yes', 'On both plans'],
      ['WhatsApp reminders', `Every booking on ${pro}`, `First ${STARTER_WHATSAPP_DAYS} days of bookings on ${starter}`],
      ['Digital products and courses', 'On both plans', `${STARTER_GOODS_COMMISSION_PCT}% commission on ${starter}, ${PRO_GOODS_COMMISSION_PCT}% on ${pro}`],
    ]);
    // TidyCal's words are split over two lines but none are dropped; null reads "Not listed", never "No".
    const words = (s) => s.toLowerCase().replace(/[:,]/g, '');
    const facts = [c.freePlan, c.paidFrom, c.currency, c.commission, c.payments, c.upi, c.whatsapp, c.digitalProducts];
    expect(rows.map(([, , theirs]) => words(theirs.join(' ')))).toEqual(facts.map((f) => words(f ?? 'Not listed')));
  });

  it('keeps the source link and the caveats under the table', () => {
    const { container } = show();
    const note = container.querySelector('#comparison table').parentElement.nextElementSibling;
    expect(note.textContent).toBe(`“Not listed” means the TidyCal pages we read don’t say. It doesn’t mean they can’t. Our ${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name} appointments covers the payment charge and tax; on ${PREMIUM_PLAN.name}, you pay them. ${STRIPE_INDIA} See Stripe’s India page. Prices checked ${CHECKED_LABEL} on TidyCal pricing. Meeticulous is not affiliated with TidyCal.`);
    const link = within(note).getByRole('link', { name: 'TidyCal pricing' });
    expect([link.getAttribute('href'), link.getAttribute('target'), link.getAttribute('rel')])
      .toEqual([COMPETITORS.tidycal.source, '_blank', 'nofollow noopener noreferrer']);
  });

  it('follows the table with three feature rows that state the fee, the WhatsApp window and both rates', () => {
    const { container } = show();
    const section = screen.getByRole('region', { name: 'Built for how India books and pays' });
    expect(section.previousElementSibling).toBe(container.querySelector('#comparison'));
    const [starter, pro] = [FREE_PLAN.name, PREMIUM_PLAN.name];
    const rows = within(section).getAllByRole('heading', { level: 3 }).map((h) => [h.textContent, plain(h.nextElementSibling.textContent)]);
    expect(rows).toEqual([
      ['Clients pay by UPI when they book', `UPI and cards go through Razorpay, on both plans. Clients also pay a ₹${PLATFORM_FEE_INR} ${PLATFORM_FEE_LABEL} on appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more.`],
      ['Reminders arrive on WhatsApp', `Clients get a message ${REMINDER_TIMES} the appointment. ${starter} covers your first ${STARTER_WHATSAPP_DAYS} days of bookings, then reminders go by email. ${pro} covers every booking.`],
      ['Sell courses and memberships too', `Sell digital products, courses and memberships from the same page as your appointments. Commission on these is ${STARTER_GOODS_COMMISSION_PCT}% on ${starter} and ${PRO_GOODS_COMMISSION_PCT}% on ${pro}.`],
    ]);
    // Only Meeticulous is described here, never what TidyCal lacks.
    expect(section.textContent).not.toContain(COMPETITORS.tidycal.name);
  });

  it('keeps the product mock-ups decorative, with a checkout total that adds up', () => {
    show();
    const section = screen.getByRole('region', { name: 'Built for how India books and pays' });
    const mockups = [...section.querySelectorAll('[aria-hidden="true"]')].filter((el) => !el.parentElement.closest('[aria-hidden="true"]'));
    expect(mockups).toHaveLength(3);
    expect(section.querySelectorAll('a, button, input')).toHaveLength(0);
    const amount = (label) => {
      const cell = within(mockups[0]).getByText(label).nextElementSibling;
      return Number(cell.textContent.replace(/\D/g, ''));
    };
    const price = amount('Price');
    expect(amount(PLATFORM_FEE_LABEL)).toBe(price >= PLATFORM_FEE_FLOOR_INR ? PLATFORM_FEE_INR : 0);
    expect(amount('Total')).toBe(price + amount(PLATFORM_FEE_LABEL));
    expect(mockups[0].textContent).toContain(`Pay ₹${amount('Total')}`);
  });

  it('prices both Meeticulous plans from the shared data, with the commission beside each', () => {
    const { container } = show();
    const section = screen.getByRole('region', { name: 'TidyCal pricing vs Meeticulous pricing' });
    expect(section.id).toBe('pricing');
    expect(section.previousElementSibling).toBe(screen.getByRole('region', { name: 'Built for how India books and pays' }));
    const card = (name) => within(section).getByRole('heading', { level: 3, name }).parentElement;
    const check = (plan, commission, goods, count, cta, href) => {
      const el = card(`Meeticulous ${plan.name}`);
      const text = plain(el.textContent);
      expect(text).toContain(`₹${plan.monthly}a month`);
      expect(text).toContain(`${commission}% commission on appointments`);
      expect(text).toContain(`${goods}% on products, courses & memberships`);
      const items = within(el).getAllByRole('listitem').map((li) => plain(li.textContent));
      expect(items).toHaveLength(count);
      items.forEach((item) => expect(plan.features).toContain(item));
      expect(within(el).getByRole('link', { name: cta }).getAttribute('href')).toBe(href);
    };
    check(FREE_PLAN, STARTER_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, 4, 'Start free', '/become-a-host');
    check(PREMIUM_PLAN, PRO_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT, 4, 'Get Pro', '/pricing');
    expect(plain(card('Meeticulous Pro').textContent)).toContain(`or ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')} a year`);
    const note = plain(container.querySelector('#pricing > div > p:last-child').textContent);
    expect(note).toBe(`Our ${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name} appointments covers the payment charge, GST, TDS and TCS. On ${PREMIUM_PLAN.name}, you pay only the payment charge and tax. Clients also pay a ₹${PLATFORM_FEE_INR} ${PLATFORM_FEE_LABEL} on Meeticulous appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more, on both plans. TidyCal prices checked ${CHECKED_LABEL}.`);
  });

  it('shows all four TidyCal plans, its fee and its own pricing page', () => {
    show();
    const c = COMPETITORS.tidycal;
    const card = within(screen.getByRole('region', { name: 'TidyCal pricing vs Meeticulous pricing' })).getByRole('heading', { level: 3, name: c.name }).parentElement;
    const rows = [...card.querySelectorAll('dl > div')].map((d) => [d.querySelector('dt').textContent, ...[...d.querySelectorAll('dd span')].map((s) => plain(s.textContent))]);
    expect(rows).toEqual([
      ['Free', '$0', 'unlimited bookings, 1 calendar connection'],
      ['Individual Lifetime', '$29', 'one-time'],
      ['Agency Lifetime', '$79', 'one-time'],
      ['Pro', '$12', '/ month or $99 / year'],
    ]);
    expect(card.textContent).toContain(c.commission);
    const links = within(card).getAllByRole('link').map((a) => ['href', 'target', 'rel'].map((k) => a.getAttribute(k)));
    expect(links).toEqual([[c.source, '_blank', 'nofollow noopener noreferrer']]);
  });

  it('lists when to pick each tool after pricing, with one free sign-up button', () => {
    show();
    const section = screen.getByRole('region', { name: 'Which one fits your work?' });
    expect(section.previousElementSibling).toBe(screen.getByRole('region', { name: 'TidyCal pricing vs Meeticulous pricing' }));
    const lists = within(section).getAllByRole('heading', { level: 3 })
      .map((h) => [h.textContent, [...h.nextElementSibling.children].map((li) => plain(li.textContent))]);
    expect(lists).toEqual([
      ['Choose Meeticulous if', [
        `You want WhatsApp reminders on every booking, on ${PREMIUM_PLAN.name}.`,
        'Your clients want to pay by UPI when they book.',
        'You want your subscription billed in rupees with GST included.',
      ]],
      [`Choose ${COMPETITORS.tidycal.name} if`, [
        'You would rather pay once than subscribe.',
        'Your clients pay through Stripe or PayPal, and you want the lower fee on a free plan.',
        'You need SMS reminders for clients in the US or Canada.',
      ]],
    ]);
    expect(section.textContent).toContain(NOT_YET);
    expect(within(section).getByRole('link', { name: 'Start free' }).getAttribute('href')).toBe('/become-a-host');
    expect(plain(section.textContent)).toContain(`${FREE_PLAN.name} is ₹${FREE_PLAN.monthly} a month, with unlimited bookings.`);
  });

  it('states the same TidyCal prices everywhere they are written', () => {
    const { container } = show();
    const c = COMPETITORS.tidycal;
    const [free, individual, agency, pro] = c.plans.map((p) => p.price);
    const yearly = c.plans[3].note.match(/\$\d+/)[0];
    [free, individual, pro].forEach((price) => expect(c.priceSummary).toContain(price));
    [individual, pro, yearly].forEach((price) => expect(c.paidFrom).toContain(price));
    const faq = container.querySelector('#faq').textContent;
    [individual, agency, pro, yearly].forEach((price) => expect(faq).toContain(price));
  });

  it('shows three steps in order, with the KYC and payout facts', () => {
    const { container } = show();
    const section = container.querySelector('section[aria-labelledby="steps-heading"]');
    expect(within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent))
      .toEqual(['Sign in and set up your page', 'Add your services', 'Share your link']);
    expect(plain(section.textContent)).toContain('To get paid, complete a one-time KYC with your PAN and bank details.');
    expect(plain(section.textContent)).toContain('about 24 hours after each session');
  });

  it('uses each mascot once and keeps all brand artwork decorative', () => {
    const { container } = show();
    const art = [...container.querySelectorAll('img[src*="/about/mascot-"], img[src*="/04-illustrations/"]')];
    art.forEach((img) => {
      expect(img.getAttribute('alt')).toBe('');
      expect(img.closest('[aria-hidden="true"]')).not.toBeNull();
    });
    // One mascot per section; the hero holds Pal twice, for its desktop and phone tiles.
    const mascots = (el) => new Set([...el.querySelectorAll('img[src*="/about/mascot-"]')].map((i) => i.getAttribute('src')));
    expect(mascots(container).size).toBe(4);
    container.querySelectorAll('section').forEach((s) => expect(mascots(s).size).toBeLessThanOrEqual(1));
    expect(container.querySelector('table img')).toBeNull();
  });

  it('quotes three hosts word for word from the shared testimonials', () => {
    show();
    const section = screen.getByRole('region', { name: 'What hosts say about getting paid' });
    const shown = [...section.querySelectorAll('figure')].map((f) => [
      f.querySelector('blockquote').textContent,
      ...[...f.querySelectorAll('figcaption p')].map((p) => p.textContent),
      f.querySelector('img').getAttribute('src'),
      f.querySelector('img').getAttribute('alt'),
    ]);
    const expected = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh']
      .map((name) => TESTIMONIALS.find((t) => t.name === name))
      .map((t) => [`\u201c${t.quote}\u201d`, t.name, t.role, t.avatar, '']);
    expect(shown).toEqual(expected);
  });

  it('lists every question under #faq with only the first answer open', () => {
    const { container } = show();
    const faq = within(container.querySelector('#faq'));
    expect(faq.getByRole('heading', { level: 2, name: 'Frequently asked questions' }).id).toBe('faq-heading');
    const items = [...container.querySelectorAll('#faq details')];
    expect(items).toHaveLength(5);
    expect(items.map((d) => d.open)).toEqual([true, false, false, false, false]);
  });

  it('closes with the free sign-up, the Starter price and a decorative mosaic', () => {
    const { container } = show();
    const section = screen.getByRole('region', { name: 'Get your own booking link' });
    expect(section.previousElementSibling).toBe(container.querySelector('#faq'));
    expect(within(section).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Start free', '/become-a-host'],
      ['See full pricing', '/pricing'],
    ]);
    expect(plain(section.textContent)).toContain(`${FREE_PLAN.name} is ₹${FREE_PLAN.monthly} a month, with unlimited bookings.`);
    const mosaic = section.querySelector('.tc-tiles--mosaic');
    expect(mosaic.getAttribute('aria-hidden')).toBe('true');
    mosaic.querySelectorAll('img').forEach((img) => expect(img.getAttribute('loading')).toBe('lazy'));
  });

  it('ends with a link to every other comparison and the full list, never to itself', () => {
    show();
    const section = screen.getByRole('region', { name: 'More comparisons' });
    expect(section.previousElementSibling).toBe(screen.getByRole('region', { name: 'Get your own booking link' }));
    const others = Object.values(COMPETITORS).filter((c) => c !== COMPETITORS.tidycal);
    expect(within(section).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ...others.map((c) => [`Meeticulous vs ${c.name}`, c.path]),
      ['All booking tool comparisons', '/compare'],
    ]);
  });
});
