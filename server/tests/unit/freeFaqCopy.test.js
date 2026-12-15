// Generated FAQ copy follows the offer: a free service / an all-free host is never
// told to "pay securely online", and drops the payment question. MIRRORS
// client/src/utils/profileFaqs.js + serviceFaqs.js (client tests: profileFaqs.test.js),
// so the bot shell's FAQPage JSON-LD says what the page shows.
const { profileFaqs, serviceFaqs } = require('../../services/seo/pageContentModel');

describe('free offer FAQ copy (server mirror)', () => {
  test('all-free host: free wording, no payment question', () => {
    const faqs = profileFaqs({ name: 'Jane' }, [{ price: 0 }, { price: 0 }]);
    expect(faqs[0].a).toBe("Pick a service on Jane's page and choose a time that suits you. It is free to book, your booking is confirmed instantly and you get reminders before the session.");
    expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(false);
  });

  test('a paid or price-on-request service keeps the payment wording', () => {
    for (const services of [[{ price: 0 }, { price: 500 }], [{ price: 0, price_on_request: true }], []]) {
      const faqs = profileFaqs({ name: 'Jane' }, services);
      expect(faqs[0].a).toMatch(/pay securely online/);
      expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(true);
    }
  });

  test('free service: free wording, no payment question', () => {
    const faqs = serviceFaqs({ title: 'SEO Consultation', price: 0 }, { name: 'Jane' });
    expect(faqs[0].a).toBe('Choose a time that suits you on this page. It is free to book. Your session with Jane is confirmed instantly, with reminders before it starts.');
    expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(false);
    const paid = serviceFaqs({ title: 'Audit', price: 900 }, { name: 'Jane' });
    expect(paid[0].a).toMatch(/pay securely online/);
  });
});
