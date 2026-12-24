// /security, /features and /features/cancellations-and-refunds.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createRequire } from 'node:module';
import Security, { FAQS as SECURITY_FAQS } from '../Security';
import FeaturesIndex, { GROUPS } from '../features/FeaturesIndex';
import CancellationsFeature, { TIERS } from '../features/CancellationsFeature';
import { FEATURES } from '../features/featureData';

const { DEFAULT_TIERS } = createRequire(import.meta.url)('../../../../server/lib/cancellationPolicy.js');
const show = (Page) => render(<MemoryRouter><Page /></MemoryRouter>);

describe('trust pages', () => {
  it.each([['Security', Security], ['FeaturesIndex', FeaturesIndex], ['CancellationsFeature', CancellationsFeature]])(
    '%s has one h1, search-sized meta and a way to start', (_, Page) => {
      show(Page);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(document.title.length).toBeLessThanOrEqual(60);
      const d = document.querySelector('meta[name="description"]').content.length;
      expect(d).toBeGreaterThanOrEqual(120);
      expect(d).toBeLessThanOrEqual(160);
      expect(document.querySelector('a[href="/become-a-host"]')).toBeTruthy();
    });

  it('/features lists every feature page', () => {
    const slugs = GROUPS.flatMap((g) => g.items.map(([slug]) => slug));
    expect(FEATURES.map((f) => f.slug).filter((s) => !slugs.includes(s))).toEqual([]);
  });

  it('refund examples match the server policy', () => {
    const rupees = TIERS.map((t) => Number(t.example.replace(/\D/g, '')));
    expect(rupees).toEqual(DEFAULT_TIERS.map((t) => t.pct * 1000));
    DEFAULT_TIERS.filter((t) => t.hours).forEach((t, i) => expect(TIERS[i].when).toContain(String(t.hours)));
  });

  it('/security claims no certificate, audit or guarantee', () => {
    const { container } = show(Security);
    expect(container.textContent).not.toMatch(/ISO ?27001|SOC ?2|audited|guarantee|100% secure|bank-grade/i);
    expect(SECURITY_FAQS.length).toBeGreaterThan(3);
  });
});
