/**
 * tests/unit/emailBrand.test.js — the email brand guard (Loop & Slot, 2026-12).
 *
 * 1. Hex colours live ONLY in services/email/emailTokens.generated.js. Other email code
 *    may hold no more than its frozen count in email-brand-debt.json (a ratchet: counts may
 *    only fall; lower the number when you pay debt down).
 * 2. The generated token file matches design-system/tokens (re-run genEmailTokens.js).
 * 3. Every seeded template, rendered through the real engine with sample data, passes the
 *    brand + deliverability checklist.
 * 4. Mail sent around the engine (raw utils/sendEmail) is frozen to today's callers.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: {}, supabase: {} }));

const fs = require('fs');
const path = require('path');

const SERVER = path.resolve(__dirname, '../..');
const DS_PUBLIC = path.resolve(SERVER, '../client/public/images/email/ds');
const DEBT = require('./email-brand-debt.json');

// A colour literal: "#abc" / "#aabbcc" after a quote, colon, equals or space. Skips HTML
// entities (&#847;) and issue refs in comments ("(#516)").
const HEX = /(?<=[:'"=\s`])#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;

const EMAIL_CODE = [
  ...fs.readdirSync(path.join(SERVER, 'services/email')).filter((f) => f.endsWith('.js')).map((f) => `services/email/${f}`),
  'config/emailTemplates.js', 'utils/adminAlert.js', 'services/weeklyHostRecap.js', 'services/crm/emailService.js',
].filter((f) => f !== 'services/email/emailTokens.generated.js');

describe('email brand guard: colours come from tokens', () => {
  test('no email file holds more hex colours than its frozen debt', () => {
    const over = [];
    for (const f of EMAIL_CODE) {
      const n = (fs.readFileSync(path.join(SERVER, f), 'utf8').match(HEX) || []).length;
      const allowed = DEBT.hex[f] || 0;
      if (n > allowed) over.push(`${f}: ${n} hex (allowed ${allowed}); use emailTokens.generated.js`);
    }
    expect(over).toEqual([]);
  });

  test('emailTokens.generated.js is fresh (run `node scripts/genEmailTokens.js` from server/)', () => {
    const { build, OUT } = require('../../scripts/genEmailTokens');
    expect(fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n')).toBe(build().replace(/\r\n/g, '\n'));
  });
});

describe('email brand guard: upright text only', () => {
  // Founder, 2026-12-24 and 2026-12-25: no italic text anywhere. `<i></i>` with nothing in it is a drawn dot.
  const ITALIC = /\bitalic\b|Instrument.Serif|<em\b|<i\b[^>]*>(?!<\/i>)/gi;
  test('no email, invoice or outreach file sets italic text or loads the old serif', () => {
    const { build } = require('../../scripts/genEmailTokens');
    const src = { 'emailTokens.generated.js': build() };
    for (const f of [...EMAIL_CODE, 'services/invoiceHtml.js', 'scripts/seedLifecycleSequences.js']) {
      src[f] = fs.readFileSync(path.join(SERVER, f), 'utf8');
    }
    const bad = Object.entries(src).flatMap(([f, s]) => (s.match(ITALIC) || []).map((hit) => `${f}: ${hit}`));
    expect(bad).toEqual([]);
  });
});

describe('email brand guard: every template renders on-brand', () => {
  const TEMPLATES = require('../../config/emailTemplates');
  const { renderEmail, isMarketing } = require('../../services/email/communicationEngine');
  const { settings, user, data } = require('../../services/email/emailFixtures');
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u;
  const BANNED = [/keep every rupee/i, /zero commission/i, /₹\s?0(?![\d.,])/];

  const rendered = TEMPLATES.map((t) => ({
    t, ...renderEmail(t, { data, user, settings, audience: t.audience === 'vendor' ? 'vendor' : 'customer' }),
  }));

  test.each(rendered.map((r) => [`${r.t.event_key}:${r.t.audience}`, r]))('%s', (_name, { t, subject, html }) => {
    const footer = html.slice(Math.max(html.lastIndexOf('mt-wordmark-inverse'), html.lastIndexOf('mt-wordmark-full-color')));
    const problems = [];
    const check = (ok, msg) => { if (!ok) problems.push(msg); };

    check(/\/images\/email\/ds\/mt-wordmark-(inverse|full-color)\.png/.test(html), 'wordmark is not the hosted Loop & Slot asset');
    check(/Rajmudra Media LLP, .*\b\d{6}, India/.test(footer), 'footer lacks the legal entity + 6-digit PIN address');
    check(/>Unsubscribe</.test(footer) === isMarketing(t.event_key), `footer unsubscribe must appear exactly when marketing (${isMarketing(t.event_key)})`);
    check(/display:none;max-height:0[^>]*>[^&<\s]/.test(html), 'missing inbox preheader');
    check(Buffer.byteLength(html) < 60 * 1024, `over 60KB (${Buffer.byteLength(html)} bytes)`);
    check(!EMOJI.test(subject) && !EMOJI.test(html), 'emoji in subject or body');
    check(!/\{\{[^}]*\}\}/.test(subject + html), 'leftover {{placeholder}}');
    check((html.match(/<img\b(?![^>]*\balt=)[^>]*>/g) || []).length === 0, 'an <img> without alt');
    check((html.match(/class="mt-btn"/g) || []).length === (html.match(/<v:roundrect/g) || []).length, 'a button without its Outlook VML twin');
    for (const re of BANNED) check(!re.test(subject + html), `banned claim ${re}`);
    const missing = [...html.matchAll(/images\/email\/ds\/([a-z0-9-]+\.png)/g)].map((m) => m[1]).filter((f) => !fs.existsSync(path.join(DS_PUBLIC, f)));
    check(missing.length === 0, `assets not in client/public: ${[...new Set(missing)].join(', ')}`);

    expect(problems).toEqual([]);
  });
});

describe('email brand guard: mail goes through the engine', () => {
  test('raw utils/sendEmail callers are frozen (new mail belongs in config/emailTemplates.js)', () => {
    const files = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', 'tests', 'coverage'].includes(e.name)) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.js') && /require\(['"][./]*(?:utils\/)?sendEmail['"]\)/.test(fs.readFileSync(p, 'utf8'))) {
          files.push(path.relative(SERVER, p).split(path.sep).join('/'));
        }
      }
    };
    walk(SERVER);
    expect(files.filter((f) => !DEBT.rawSendEmail.includes(f) && f !== 'utils/sendEmail.js')).toEqual([]);
  });
});
