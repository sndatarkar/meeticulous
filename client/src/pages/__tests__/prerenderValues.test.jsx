import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ShareRow } from '../BlogPost';
import { Counter } from '../for/ProfessionLandingV2';

// Readiness 2026-12-10: what the prerender bakes into server HTML.
describe('prerendered values', () => {
  it('blog share links use the canonical URL, never the build host', () => {
    const out = renderToStaticMarkup(<ShareRow title="T" url="https://meeticulous.com/blog/x" />);
    expect(out).toContain(encodeURIComponent('https://meeticulous.com/blog/x'));
    expect(out).not.toContain('localhost');
  });

  it('stat counters render their final value, not 0', () => {
    expect(renderToStaticMarkup(<Counter to={24} suffix="/7" />)).toBe('<span>24/7</span>');
    expect(renderToStaticMarkup(<Counter to={4} prefix="~₹" suffix="/day" />)).toBe('<span>~₹4/day</span>');
  });
});
