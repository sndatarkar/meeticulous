/**
 * tests/unit/emailBodies.test.js
 * Integration: every seeded template renders with no leftover {{tokens}}, the CTA
 * stays brand crimson, and category hero blocks appear. Renders via the pure
 * resolver + layout (mirrors communicationEngine.renderEmail) so no DB is needed.
 */
'use strict';

const TEMPLATES = require('../../config/emailTemplates');
const { buildGlobals, resolveTemplate, resolveString } = require('../../services/email/placeholderResolver');
const { renderLayout } = require('../../services/email/emailLayout');

const { settings, data } = require('../../services/email/emailFixtures');

// Mirror of communicationEngine.renderEmail (kept DB-free for unit testing).
function render(template, audience) {
  const globals = buildGlobals(settings, { name: 'Naman Acharya', email: 'n@x.com', username: 'naman' });
  const r = resolveTemplate(template, data, globals);
  const previewText = resolveString(template.preview_text || '', { ...globals, ...data }).text;
  return renderLayout({
    audience, bodyHtml: r.html, previewText,
    ctaLabel: r.ctaLabel, ctaUrl: r.ctaUrl, emailCategory: template.email_category || '', settings, data,
  });
}

describe('email bodies — full render', () => {
  test('no template leaks a raw {{token}}; the CTA is the maroon pill with a VML twin', () => {
    const { color } = require('../../services/email/emailTokens.generated');
    for (const t of TEMPLATES) {
      const html = render(t, t.audience);
      expect(html).not.toMatch(/\{\{[a-z0-9_]+\}\}/i);
      if (t.cta_label && t.cta_url) {
        expect(html).toContain(`fillcolor="${color.bgBrand}"`);
        expect(html).toContain('class="mt-btn"');
      }
    }
  });

  test('OTP email shows the code on the blush panel', () => {
    const { color } = require('../../services/email/emailTokens.generated');
    const otp = TEMPLATES.find((x) => x.event_key === 'BOOKING_OTP');
    const html = render(otp, 'all');
    expect(html).toContain('131289');
    expect(html).toContain(color.bgBlush);
  });

  test('Booking confirmed shows the booking ref, booking card and the centred wordmark', () => {
    const bc = TEMPLATES.find((x) => x.event_key === 'BOOKING_CONFIRMED_CUSTOMER');
    const html = render(bc, 'all');
    expect(html).toContain('Booking #1A2B3C4D');                       // ref above the title
    expect(html).toContain('Career Direction Consultation');
    expect(html).toContain('Mon, 16 Feb 2026');
    expect(html).toContain('10:15 AM IST');                            // time carries the timezone
    expect(html).toContain('calendar.google.com/calendar/render');    // add-to-calendar link
    expect(html).toMatch(/full refund/i);                             // cancellation policy line
    expect(html).toContain('mt-wordmark-inverse.png');                 // one brand sign, no pill
    expect(html).not.toContain('mt-ee-thread-pink-right'); // header thread; the footer always closes with the rose thread
  });

  test('no template carries a second palette (green/orange/slate)', () => {
    for (const t of TEMPLATES) {
      const html = render(t, t.audience);
      expect(html).not.toMatch(/#1aa463|#056800|#e8fff1|#b8410f|#fff4ed|#41506a|#eef1f5/i);
    }
  });
});
