import { describe, test, expect } from 'vitest';
import { profileFaqs } from '../profileFaqs';
import { serviceFaqs } from '../serviceFaqs';

describe('profileFaqs', () => {
  test('always includes a booking + payment question', () => {
    const faqs = profileFaqs({ host: { name: 'Jane' }, services: [] });
    expect(faqs.some((f) => /how do i book jane/i.test(f.q))).toBe(true);
    expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(true);
    faqs.forEach((f) => { expect(f.q).toBeTruthy(); expect(f.a).toBeTruthy(); });
  });

  test('quotes the lowest real price when services are priced', () => {
    const faqs = profileFaqs({ host: { name: 'Jane' }, services: [{ price: 900 }, { price: 500 }, { price: 0 }] });
    const priceQ = faqs.find((f) => /how much/i.test(f.q));
    expect(priceQ.a).toContain('₹500');
  });

  test('adds a profession question only when profession is set', () => {
    const withProf = profileFaqs({ host: { name: 'Jane', profession: 'Therapist', location: 'Pune' }, services: [] });
    expect(withProf.find((f) => /what does jane do/i.test(f.q)).a).toContain('Therapist based in Pune');
    const noProf = profileFaqs({ host: { name: 'Jane' }, services: [] });
    expect(noProf.some((f) => /what does jane do/i.test(f.q))).toBe(false);
  });

  test('all-free host: no "pay securely online" and no payment question', () => {
    const faqs = profileFaqs({ host: { name: 'Jane' }, services: [{ price: 0 }, { price: 0 }] });
    const book = faqs.find((f) => /how do i book jane/i.test(f.q));
    expect(book.a).not.toMatch(/pay/i);
    expect(book.a).toBe("Pick a service on Jane's page and choose a time that suits you. It is free to book, your booking is confirmed instantly and you get reminders before the session."); // = server mirror
    expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(false);
  });

  test('one paid or price-on-request service keeps the payment wording', () => {
    for (const services of [[{ price: 0 }, { price: 500 }], [{ price: 0, price_on_request: true }]]) {
      const faqs = profileFaqs({ host: { name: 'Jane' }, services });
      expect(faqs[0].a).toMatch(/pay securely online/);
      expect(faqs.some((f) => /payment secure/i.test(f.q))).toBe(true);
    }
  });
});

describe('serviceFaqs', () => {
  test('a free service never asks the guest to pay', () => {
    const faqs = serviceFaqs({ service: { title: 'SEO Consultation', price: 0 }, vendor: { name: 'Jane' } });
    expect(faqs[0].answer).toBe('Choose a time that suits you on this page. It is free to book. Your session with Jane is confirmed instantly, with reminders before it starts.'); // = server mirror
    expect(JSON.stringify(faqs)).not.toMatch(/pay securely/i);
    expect(faqs.some((f) => /payment secure/i.test(f.question))).toBe(false);
  });

  test('a paid service keeps the payment wording', () => {
    const faqs = serviceFaqs({ service: { title: 'Audit', price: 900 }, vendor: { name: 'Jane' } });
    expect(faqs[0].answer).toMatch(/pay securely online/);
    expect(faqs.some((f) => /payment secure/i.test(f.question))).toBe(true);
  });
});
