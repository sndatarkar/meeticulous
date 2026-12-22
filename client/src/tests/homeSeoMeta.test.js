import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Homepage and /appointment-booking-software meta (founder, 2026-12-23).
 *
 * The homepage is the brand page: its title leads with the name. The search term
 * belongs to /appointment-booking-software. If the homepage title drifts back to
 * "Appointment Booking Software", the two pages compete for the same query.
 */
const read = (f) => fs.readFileSync(path.resolve(__dirname, '../pages', f), 'utf-8');
// Both pages pass their meta to HomeLayout as `seo: { title: "…", … }`.
const meta = (f) => {
  const src = read(f);
  const seo = src.slice(src.indexOf('  seo: {'));
  return (name) => seo.match(new RegExp(`\\n\\s*${name}: "([^"]*)"`))?.[1];
};
const home = meta('Home.jsx');
const search = meta('AppointmentBookingSoftware.jsx');

describe('Home and booking software page meta', () => {
  it.each([['home', home], ['search', search]])('%s: title ≤ 60, description 140–160 and mentions UPI', (_n, prop) => {
    expect(prop('title').length).toBeLessThanOrEqual(60);
    expect(prop('description').length).toBeGreaterThanOrEqual(140);
    expect(prop('description').length).toBeLessThanOrEqual(160);
    expect(prop('description')).toMatch(/UPI/);
  });

  it('only the search page targets the search term', () => {
    expect(home('title')).toMatch(/^Meeticulous/);
    expect(home('title')).not.toMatch(/booking software/i);
    expect(search('title')).toMatch(/Appointment Booking Software/);
  });

  it('the structured-data price comes from the plan data', () => {
    expect(read('AppointmentBookingSoftware.jsx')).toContain('price: String(PREMIUM_PLAN.yearly)');
  });
});
