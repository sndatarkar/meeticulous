// Audit M-4: /become-a-host carries real host-acquisition content below the
// unchanged Google/LinkedIn sign-in, with a FAQPage that matches the visible FAQ
// and pricing taken from data/plans.js.
import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: null, startVendorGoogleAuth: vi.fn() }) }));
vi.mock('../../components/ContinueWithLinkedIn', () => ({ default: () => null, useLinkedinEnabled: () => false }));
// Flags settled and onboarding_v2 off: today's Google button.
vi.mock('../../hooks/useFeatureFlags', () => ({ default: () => ({ flags: {}, on: () => true, ready: true }) }));
// CI runs in UTC, which reads as a visitor outside India.
vi.mock('../../lib/pricingRegion', () => ({ getPricingRegion: () => 'IN' }));
const seoProps = vi.fn();
vi.mock('../../components/common/Seo', () => ({ default: (p) => { seoProps(p); return null; } }));

import BecomeAHost, { HOST_FAQS } from '../BecomeAHost';
import { PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT } from '../../data/plans';
import { ALL_IN_LINE, ALL_IN_EXAMPLE_LINE, ALL_IN_SHORT, PRO_LINE } from '../../data/allIn';

const page = () => render(<MemoryRouter><BecomeAHost /></MemoryRouter>);

describe('/become-a-host content', () => {
  it('keeps the sign-in (Google, no password field) and adds the host sections', () => {
    const { container } = page();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeTruthy();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    for (const h of ['What you get as a host', 'How it works', ALL_IN_LINE, 'Questions hosts ask']) {
      expect(screen.getByRole('heading', { level: 2, name: h })).toBeTruthy();
    }
    expect(container.textContent.split(/\s+/).length).toBeGreaterThan(400);
  });

  it('prices come from plans.js and every 0% claim names Pro', () => {
    const { container } = page();
    const text = container.textContent;
    expect(text).toContain(ALL_IN_EXAMPLE_LINE);
    expect(text).toContain(`${ALL_IN_SHORT} On products, courses and memberships it’s ${STARTER_GOODS_COMMISSION_PCT}%`);
    expect(text).toContain(`On Pro appointments: ${PRO_LINE}`);
    expect(text).toContain(`₹${PREMIUM_PLAN.monthly} a month`);
    expect(text).not.toMatch(/paid instantly/i);
    (text.match(/[^.]*\b0% [^.]*?commission[^.]*/gi) || []).forEach((s) => expect(s).toMatch(/Pro/));
  });

  // Founder's public line, 2026-12-26. Pro still pays commission on products, courses and memberships,
  // so "no commission" always names appointments.
  it('says free to start, and "no commission" only about Pro appointments', () => {
    const { container } = page();
    expect(screen.getByText('Get started for free. No commission on Pro appointments.')).toBeTruthy();
    (container.textContent.match(/no commission[^.]*/gi) || []).forEach((s) => expect(s).toMatch(/Pro appointments/));
  });

  it('FAQPage JSON-LD is exactly the visible FAQ', () => {
    page();
    const ld = seoProps.mock.calls.at(-1)[0].jsonLd.find((n) => n['@type'] === 'FAQPage');
    expect(ld.mainEntity.map((q) => q.name)).toEqual(HOST_FAQS.map((f) => f.q));
    HOST_FAQS.forEach((f) => expect(screen.getByText(f.a)).toBeTruthy());
  });

  it('carries the founder byline in schema only (visible line removed 2026-12-22)', () => {
    page();
    const graph = seoProps.mock.calls.at(-1)[0].jsonLd.flatMap((n) => n['@graph'] || []);
    expect(graph.map((n) => n['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebPage', 'Person']));
    expect(screen.queryByText(/Reviewed by/)).toBeNull();
  });
});
