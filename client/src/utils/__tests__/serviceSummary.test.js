import { describe, it, expect } from 'vitest';
import { serviceSummary, serviceDescription } from '../seo.js';

// Audit G-3 — MIRRORS server/services/seo/catalogSeo.js serviceSummary (same cases there).
describe('serviceSummary', () => {
  it('drops a summary that only repeats the title', () => {
    const svc = { title: 'Code review', short_description: 'Code review', price: 0, duration: 30 };
    expect(serviceSummary(svc)).toBe('');
    expect(serviceDescription({ service: svc, vendor: { name: 'Asha' } })).not.toMatch(/Code review\. Code review/);
  });
  it('falls back to the description and keeps real summaries', () => {
    expect(serviceSummary({ title: 'SEO culsantancy', short_description: 'Seo culsantancy.', description: 'A 30-minute audit of your site.' }))
      .toBe('A 30-minute audit of your site.');
    expect(serviceSummary({ title: 'Mock', short_description: 'Full-loop mock with feedback' })).toBe('Full-loop mock with feedback');
  });
});
