import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CalComAlternative from '../compare/CalComAlternative';
import { sharedRows } from '../compare/BookingToolComparison';
import { C } from '../compare/calcom/shared';
import { NOT_YET, STRIPE_INDIA } from '../../data/competitors';
import { TESTIMONIALS } from '../../data/testimonials';

vi.mock('../../hooks/useDocumentMeta', () => ({ default: () => {} }));
const founding = vi.hoisted(() => ({ spots: null }));
vi.mock('../../hooks/useFoundingSpots', () => ({ default: () => founding.spots }));

afterEach(() => { cleanup(); founding.spots = null; });
const show = () => render(<MemoryRouter><CalComAlternative /></MemoryRouter>);

describe('/compare/cal-com-alternative hero', () => {
  it('has one h1 whose text is the search phrase, without the drawn chips', () => {
    const { container } = show();
    const h1s = container.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe('Cal.com alternative for India');
  });

  it('keeps both hero links', () => {
    show();
    const hero = within(screen.getByRole('heading', { level: 1 }).closest('section'));
    expect(hero.getByRole('link', { name: 'Get Started - Free' }).getAttribute('href')).toBe('/become-a-host');
    expect(hero.getByRole('link', { name: 'Compare Side by Side' }).getAttribute('href')).toBe('#comparison');
    expect(document.getElementById('comparison')).toBeTruthy();
  });

  it('the film is hidden from screen readers and can be paused', () => {
    const { container } = show();
    const screens = container.querySelector('.cal-demo .ck');
    expect(screens.getAttribute('aria-hidden')).toBe('true');
    expect(screens.hasAttribute('inert')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('try it yourself: pick a time, pay, get booked, then start again', async () => {
    const { container } = show();
    const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
    press('Try it yourself');
    expect(container.querySelector('.cal-demo .ck').hasAttribute('inert')).toBe(false);
    expect(screen.getByRole('button', { name: 'Pick a time' }).disabled).toBe(true);
    press('Friday, 15 January');
    press('10:00 AM');
    press('Continue');
    // Example details, never the visitor's own.
    container.querySelectorAll('.cal-demo input').forEach((input) => expect(input.readOnly).toBe(true));
    press('Send my code');
    press('Verify and pay ₹1,010');
    press('Pay ₹1,010');
    expect(await screen.findByText('You’re booked.', {}, { timeout: 5000 })).toBeTruthy();
    expect(container.querySelector('.cal-demo .ck-ticket').textContent).toContain('Fri, 15 Jan');
    press('Start again');
    expect(screen.getByText('When works for you?')).toBeTruthy();
  }, 10000);

  // The autopilot finds its buttons by data-cue. A renamed cue would freeze the film silently.
  it('the film plays through to the booking', async () => {
    const watching = vi.spyOn(window, 'IntersectionObserver').mockImplementation(function Seen(callback) {
      return { observe: () => callback([{ isIntersecting: true }]), disconnect: () => {} };
    });
    vi.useFakeTimers();
    try {
      const { container } = show();
      // Small steps: React only redraws when each act() ends, and the film waits on the redraw.
      for (let ms = 0; ms < 30000 && !container.querySelector('.cal-demo .ck-ticket'); ms += 100) {
        await act(() => vi.advanceTimersByTimeAsync(100));
      }
      expect(container.querySelector('.cal-demo .ck-ticket').textContent).toContain('Thu, 14 Jan');
      expect(container.querySelector('.cal-demo .ck-boxes').textContent).toContain('paid by UPI');
    } finally {
      vi.useRealTimers();
      watching.mockRestore();
    }
  }, 20000);
});

describe('/compare/cal-com-alternative "Which one fits"', () => {
  it('appears once, before the table, with every reason for both sides', () => {
    show();
    const heading = screen.getByRole('heading', { level: 2, name: 'Which one fits your work?' });
    expect(heading.compareDocumentPosition(document.getElementById('comparison')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const section = heading.closest('section');
    [
      'Your clients want to pay by UPI when they book.',
      'You want to be paid in rupees, with no Stripe or PayPal account to open.',
      'You sell digital products, courses or memberships beside your appointments.',
      'You want your subscription billed in rupees with GST included.',
      'You work alone, need scheduling only, and want it free with no usage limits.',
      'You run a team and want per-user team plans.',
      'You already take payments through Stripe or PayPal.',
    ].forEach((reason) => expect(section.textContent).toContain(reason));
  });

  it('says what we do not do yet, and that Stripe is invite-only in India', () => {
    show();
    expect(screen.getByRole('heading', { name: 'Choose Cal.com if' }).parentElement.textContent).toContain(NOT_YET);
    expect(document.getElementById('comparison').textContent).toContain(STRIPE_INDIA);
  });

  it('opens one reason at a time', () => {
    show();
    const section = screen.getByRole('heading', { name: 'Which one fits your work?' }).closest('section');
    const cards = within(section).getAllByRole('button');
    const state = () => cards.map((c) => c.getAttribute('aria-pressed'));
    expect(state()).toEqual(['true', 'false', 'false', 'false']);
    fireEvent.click(cards[2]);
    expect(state()).toEqual(['false', 'false', 'true', 'false']);
  });
});

describe('/compare/cal-com-alternative sections', () => {
  it('has every section once, in order, under one h1', () => {
    const { container } = show();
    expect([...container.querySelectorAll('h2')].map((h) => h.textContent)).toEqual([
      'Which one fits your work?',
      'Pricing and features side by side',
      'What you get with Meeticulous',
      'Made for the work you do',
      'What each one costs',
      'What our hosts say',
      'Frequently asked questions',
      'More comparisons',
    ]);
  });

  it('table shows every shared row, and unknown facts as "Not listed", never "No"', () => {
    show();
    const table = screen.getByRole('table');
    sharedRows(C).forEach(([label, ours, theirs]) => {
      const row = within(table).getByRole('rowheader', { name: label }).closest('tr');
      const [us, them] = within(row).getAllByRole('cell');
      expect(us.textContent).toBe(ours);
      expect(them.textContent).toBe(theirs ?? 'Not listed');
    });
  });

  it('Pro price switches between monthly and yearly', () => {
    show();
    const pro = within(screen.getByRole('group', { name: 'Pro billing period' }).closest('.bg-maroon'));
    expect(pro.getByText('₹199')).toBeTruthy();
    fireEvent.click(pro.getByRole('button', { name: 'Yearly' }));
    expect(pro.getByText('₹1,199')).toBeTruthy();
    expect(pro.queryByText('₹199')).toBeNull();
  });

  it('founding price shows on yearly only, and only while places are left', () => {
    const offer = /Founding price: ₹899 a year for the first 100 Pro customers, locked for life\. After those 100 places, Pro is ₹1,199 a year\. GST included\./;
    const yearly = () => fireEvent.click(screen.getByRole('button', { name: 'Yearly' }));
    founding.spots = { limit: 100, left: 40, open: true };
    show();
    expect(screen.queryByText(offer)).toBeNull();
    yearly();
    expect(screen.getByText(offer)).toBeTruthy();
    cleanup();
    founding.spots = null; // closed, or the count could not be loaded
    show();
    yearly();
    expect(screen.queryByText(/Founding price/)).toBeNull();
  });

  // Pricing.jsx picks features by their first words and splits Cal.com's price out of a sentence.
  it('pricing cards show the intended features and Cal.com price', () => {
    show();
    const pricing = screen.getByRole('heading', { name: 'What each one costs' }).closest('section');
    expect([...pricing.querySelectorAll('ul li')].map((li) => li.textContent)).toEqual([
      'Booking page + UPI payments',
      '24-hour and 1-hour reminders',
      'WhatsApp reminders for your first 14 days of bookings',
      'Payouts to your bank',
      'WhatsApp reminders on every booking',
      'Guests reschedule themselves + reschedule alerts',
      'Client CRM: every client, full history & export',
      'Booking caps per day, week and guest',
    ]);
    expect(within(pricing).getByText('$0')).toBeTruthy();
    expect(within(pricing).getByText('for one person')).toBeTruthy();
  });

  it('quotes are word for word from testimonials.js, without the plan-specific commission quote', () => {
    const { container } = show();
    const quotes = [...container.querySelectorAll('blockquote')].map((q) => q.textContent);
    expect(quotes).toHaveLength(6);
    quotes.forEach((q) => expect(TESTIMONIALS.map((t) => t.quote)).toContain(q));
    expect(container.textContent).not.toContain('Arjun Ravikumar');
  });

  it('keeps every FAQ answer in the page while closed', () => {
    show();
    const rows = [...document.querySelectorAll('#faq details')];
    expect(rows).toHaveLength(6);
    rows.forEach((row) => {
      expect(row.open).toBe(false);
      expect(row.getAttribute('name')).toBe('calcom-faq'); // a shared name = one open at a time
      expect(row.querySelector('p').textContent.length).toBeGreaterThan(40);
    });
  });

  it('answers the Razorpay and best-alternative questions fairly', () => {
    show();
    const answer = (q) => screen.getByText(q).closest('details').querySelector('p').textContent;
    expect(answer('Does Cal.com work with Razorpay?')).toContain(`not in Cal.com's list of payment apps, which shows ${C.paymentApps}`);
    expect(answer('What is the best Cal.com alternative in India?')).toMatch(/^It depends .* Cal\.com is still a good choice\.$/);
  });
});
