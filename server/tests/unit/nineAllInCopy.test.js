/**
 * Starter's 9% on appointments includes the payment charge, GST, TDS and TCS (with a PAN
 * on file). Everything we send or let Tithi say must agree, and must say the outcome only:
 * no promise words, and nothing about how we fund it.
 */
'use strict';

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));

const TEMPLATES = require('../../config/emailTemplates');
const { renderEmail } = require('../../services/email/communicationEngine');
const { settings, user, data } = require('../../services/email/emailFixtures');
const { P2_TEMPLATES } = require('../../services/email/p0');
const { ENTRIES } = require('../../services/bot/savedAnswers');
const { pricingReply } = require('../../services/botService');
const { PRODUCT_FACTS } = require('../../scripts/replyRadar');
const { PRO_PAYS_FROM } = require('../../lib/planCopy');
const FAQS = require('../../scripts/data/botFaqs.json');

const textOf = (html) => html.replace(/<(style|head)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;/g, "'").replace(/\s+/g, ' ');
const email = (key) => { const { subject, html } = renderEmail(TEMPLATES.find((t) => t.event_key === key), { data, user, settings }); return `${subject} ${textOf(html)}`; };
const FEE_EMAILS = ['SUBSCRIPTION_EXPIRING', 'UPGRADE_COMMISSION_NUDGE', 'PRO_UPGRADE_CLIENTS', 'FOUNDING_SPOTS_LOW', 'PRO_UPGRADE_FOUNDER'];

const PIECES = [
  ...TEMPLATES.map((t) => [`email ${t.event_key}/${t.audience || 'all'}`, `${t.subject} ${t.preview_text || ''} ${textOf(t.html_content)}`]),
  ...P2_TEMPLATES.map((t) => [`email ${t.id}`, `${textOf(t.renderHtml({}))} ${t.renderText({})}`]),
  ...FAQS.map((f) => [`faq ${f.pattern}`, f.answer]),
  ...ENTRIES.flatMap((e) => [...e.say, ...(e.hi || [])].map((s, i) => [`saved ${e.key} ${i}`, s])),
  ...['starter price', 'pro price', 'what are your prices'].map((q) => [`pricing "${q}"`, pricingReply(q)]),
  ['reply radar facts', PRODUCT_FACTS],
];

const OLD = [
  /(?:gateway|payment)[^.]{0,60}\bappl(?:y|ies)\b[^.]{0,20}\bboth plans/i,
  /what 9% cost/i,
  /1,11[01]\b|2,21[012]\b/,
  /9% ?\+ ?GST/i,
  /appointments[^.]{0,60}(?:gateway fee|payment charge)[^.]{0,30}(?:are separate|alag se)/i,
];
const HOW_WE_DO_IT = /\bwe(?:'ll)? (?:absorb|bear|pay your|fund|cover your)\b|\bon us\b(?=[;:.,][^.]*(?:gateway|tax))|(?:gateway|payment|taxes)[^.]{0,30}\bare on us\b/i;

test.each(PIECES)('%s carries no old fee claim', (_, text) => {
  for (const re of OLD) expect(text).not.toMatch(re);
  expect(text).not.toMatch(HOW_WE_DO_IT);
});

test('₹910 is only said together with the PAN condition', () => {
  const said = PIECES.filter(([, t]) => t.includes('₹910'));
  expect(said.length).toBeGreaterThan(3);
  for (const [name, t] of said) expect([name, /\bPAN\b/.test(t)]).toEqual([name, true]);
});

test('the same break-even everywhere, worked out by proSaving', () => {
  expect(PRO_PAYS_FROM).toEqual({ yearly: '₹1,530', monthly: '₹3,050' });
  for (const t of [email('UPGRADE_COMMISSION_NUDGE'), email('PRO_UPGRADE_FOUNDER'), pricingReply('what are your prices'), PRODUCT_FACTS, ...['plans pricing', 'price', 'what does it cost'].map((p) => FAQS.find((f) => f.pattern === p).answer)]) expect(t).toContain(PRO_PAYS_FROM.yearly);
});

describe('emails', () => {
  test.each(FEE_EMAILS)('%s says the payment charge is inside the 9%%', (key) => {
    expect(email(key)).toMatch(/includ/i);
  });
  test('the upgrade nudge sells the real saving, not the cost of our 9%', () => {
    const t = TEMPLATES.find((x) => x.event_key === 'UPGRADE_COMMISSION_NUDGE');
    expect(t.subject).toBe("You've outgrown 9%");
    expect(email('UPGRADE_COMMISSION_NUDGE')).toContain(data.pro_saving);
    expect(email('FOUNDING_SPOTS_LOW')).toContain(data.pro_saving);
  });
});

describe('Tithi: what does the 9% cover?', () => {
  test('plan overviews say what is included', () => {
    expect(pricingReply('what are your prices')).toMatch(/9%[^\n]*payment charge, GST, TDS and TCS/);
    expect(pricingReply('starter price')).toMatch(/PAN/);
    expect(pricingReply('pro price')).toMatch(/payment charge and TDS\/TCS come off/);
  });
  test('the question itself goes to the written answer, not the plan overview', () => {
    for (const q of ['What does the 9% cover?', '9% mein kya kya shamil hai?', 'what is included in the 9%']) expect(pricingReply(q)).toBeNull();
    for (const p of ['what does the 9% cover', '9% mein kya']) {
      const a = FAQS.find((f) => f.pattern === p).answer;
      expect(a).toMatch(/TDS/); expect(a).toMatch(/PAN/); expect(a).toMatch(/payout statement/);
    }
  });
});
