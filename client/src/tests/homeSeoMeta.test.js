import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Homepage <title> / meta description budget (SEO audit M-5, 2026-12-09).
 *
 * Founder ruling: the visible H1 keeps "Pros & Bros", but the title and meta
 * description lead with search terms and fit the SERP snippet — title ≤ 60,
 * description 140–160. Read from source (the prerender bakes whatever <Seo> gets).
 */
const src = fs.readFileSync(path.resolve(__dirname, '../pages/Home.jsx'), 'utf-8');
const seo = src.slice(src.indexOf('<Seo'), src.indexOf('/>', src.indexOf('<Seo')));
const prop = (name) => seo.match(new RegExp(`\\n\\s*${name}="([^"]*)"`))?.[1];

describe('Home SEO meta', () => {
  it('title is ≤ 60 chars and leads with the search term', () => {
    const title = prop('title');
    expect(title).toBeTruthy();
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toMatch(/^Appointment Booking/);
    expect(title).not.toMatch(/Bros/);
  });

  it('description is 140–160 chars', () => {
    const description = prop('description');
    expect(description).toBeTruthy();
    expect(description.length).toBeGreaterThanOrEqual(140);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).toMatch(/UPI/);
  });
});
