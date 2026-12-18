/**
 * Batch 2 of the email redesign: the 20 money, KYC, plan, gift and support emails.
 * Guards the facts the move must not lose and the rows that must vanish when empty.
 */
'use strict';

const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) }, supabase: {} }));

const TEMPLATES = require('../../config/emailTemplates');
const { readDesign } = require('../../services/email/emailShells');
const { renderEmail } = require('../../services/email/communicationEngine');
const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');

// Every {{field}} each email used before the redesign.
const OLD_FIELDS = {
  KYC_APPROVED: ['first_name', 'dashboard_url'],
  KYC_REJECTED: ['review_note', 'support_email', 'dashboard_url'],
  PROFILE_VERIFIED: ['first_name', 'verification_status', 'profile_url'],
  PROFILE_REJECTED: ['verification_status', 'support_email', 'dashboard_url'],
  PLAN_GIFT_RECEIVED: ['gift_headline', 'tenure', 'first_name', 'end_date', 'gift_note', 'dashboard_url'],
  PLAN_GIFT_ENDING: ['ends_in', 'end_date', 'first_name', 'upgrade_url'],
  PLAN_GIFT_ENDED: ['first_name', 'upgrade_url'],
  EARNING_REVERSED: ['first_name', 'payout_amount', 'dashboard_url'],
  PAYOUT_SENT: ['payout_amount', 'first_name', 'commission_line', 'dashboard_url'],
  PAYOUT_FAILED: ['payout_amount', 'first_name', 'dashboard_url'],
  PAYOUT_DELAY_HOLIDAY: ['holiday', 'holiday_date', 'payout_amount', 'expected_date', 'first_name', 'dashboard_url'],
  PAYOUT_VERIFICATION_NEEDED: ['first_name', 'dashboard_url'],
  REFERRAL_REWARD_RELEASED: ['reward_amount', 'first_name', 'dashboard_url'],
  // days_left → the date alone: the old subject read "renews in 1 days" on the last day.
  SUBSCRIPTION_EXPIRING: ['plan_name', 'expiry_date', 'first_name', 'renew_url', 'commission_pct', 'crm_limit'],
  SUBSCRIPTION_HALTED: ['plan_name', 'first_name', 'dashboard_url'],
  SUBSCRIPTION_PURCHASED: ['plan_name', 'first_name', 'amount_charged', 'expiry_date', 'invoice_url', 'dashboard_url'],
  SUBSCRIPTION_RENEWED: ['plan_name', 'first_name', 'amount_charged', 'expiry_date', 'invoice_url', 'dashboard_url'],
  FEEDBACK_STATUS_CHANGED: ['feedback_subject', 'status_label', 'admin_response', 'dashboard_url'],
  SUPPORT_REPLY: ['first_name', 'agent_name', 'reference', 'preview', 'chat_url'],
  SUPPORT_RESOLVED: ['first_name', 'reference', 'chat_url'],
};
const GIFTS = ['PLAN_GIFT_RECEIVED', 'PLAN_GIFT_ENDING', 'PLAN_GIFT_ENDED'];
const BATCH_2 = Object.keys(OLD_FIELDS);
const tpl = (key) => TEMPLATES.find((t) => t.event_key === key);
const render = (key, data = {}) => renderEmail(tpl(key), { data: { ...fixtures, ...data }, user, settings });

describe('batch 2 templates', () => {
  test.each(BATCH_2)('%s uses its approved family', (key) => {
    expect(tpl(key)).toBeDefined();
    expect(readDesign(tpl(key).html_content)?.opts.family).toBe(GIFTS.includes(key) ? 'lifecycle' : 'transactional');
  });

  test.each(BATCH_2)('%s keeps every detail the old email had', (key) => {
    const t = tpl(key);
    const all = [t.subject, t.preview_text, t.html_content, t.cta_label, t.cta_url, JSON.stringify(readDesign(t.html_content)?.opts)].join(' ');
    expect(OLD_FIELDS[key].filter((f) => !new RegExp(`\\{\\{\\s*${f}\\s*\\}\\}|"key":"${f}"`).test(all))).toEqual([]);
  });

  test.each(BATCH_2)('%s is safe to send', (key) => {
    const { subject, html, missing } = render(key);
    expect(missing).toEqual([]);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"/);
    expect(html).not.toMatch(/<svg|Unsubscribe/i);
    expect(/em-mascot/.test(html)).toBe(GIFTS.includes(key)); // mascots only in lifecycle mail
    expect(subject + html).not.toContain('\u2014');
  });

  test('the Pro rate is always said for appointments, never for everything', () => {
    for (const key of BATCH_2) {
      const { html } = render(key);
      expect(html).not.toMatch(/commission-free|0% commission on bookings|every booking/i);
      for (const m of html.match(/0% (Meeticulous )?commission[^.<]{0,40}/g) || []) expect(m).toMatch(/appointments/);
    }
  });
});

describe('details that come and go', () => {
  test('payout: the commission line shows only when there is one', () => {
    expect(render('PAYOUT_SENT', { commission_line: 'You paid ₹90 in commission.' }).html).toContain('You paid ₹90 in commission.');
    expect(render('PAYOUT_SENT', { commission_line: '' }).html).not.toContain('Commission on this booking');
  });
  test('plan receipt: no invoice button when there is no invoice', () => {
    expect(render('SUBSCRIPTION_PURCHASED').html).toContain('>View GST invoice<');
    expect(render('SUBSCRIPTION_PURCHASED', { invoice_url: '' }).html).not.toContain('GST invoice');
  });
  test('gift mail keeps the sender\'s photo signature', () => {
    for (const [key, name] of [['PLAN_GIFT_RECEIVED', 'Shubham'], ['PLAN_GIFT_ENDING', 'Tithi'], ['PLAN_GIFT_ENDED', 'Tithi']]) {
      expect(render(key).html).toMatch(new RegExp(`<img[^>]*alt="${name}"`));
    }
  });
  test('gift note and feedback reply drop out when blank', () => {
    expect(render('PLAN_GIFT_RECEIVED', { gift_note: '' }).html).not.toContain('A note from Shubham');
    expect(render('FEEDBACK_STATUS_CHANGED', { admin_response: '' }).html).not.toContain('Our reply');
  });
  test('what an agent types is shown as text', () => {
    expect(render('SUPPORT_REPLY', { preview: '<b>hi</b>' }).html).toContain('&lt;b&gt;hi&lt;/b&gt;');
  });
});

describe('support emails move from the database into code', () => {
  const { syncTemplates, templateHash, toRow } = require('../../services/email/templateSync');
  // The rows v3.237 inserted, exactly as they are live (read 2026-12-15).
  const LIVE = require('./support-email-v3237.json');
  const run = async (row) => {
    const updates = [];
    mockFrom.mockImplementation(() => {
      const c = {
        select: () => c, upsert: async () => ({ error: null }),
        update: (v) => { updates.push(v); return c; }, insert: async (v) => { updates.push({ inserted: v }); return { error: null }; },
        eq: () => c, then: (r) => r({ data: [row], error: null }),
      };
      return c;
    });
    const out = await syncTemplates({ templates: [tpl(row.event_key)] });
    return { out, updates };
  };

  test.each(LIVE.map((r) => [r.event_key, r]))('%s: the untouched row is updated', async (_k, row) => {
    const { out, updates } = await run({ id: 'x', ...row, seed_hash: null });
    expect(out.kept).toEqual([]);
    expect(updates[0].html_content).toBe(tpl(row.event_key).html_content);
    expect(updates[0].seed_hash).toBe(templateHash(toRow(tpl(row.event_key))));
  });

  test('a row someone edited is still kept', async () => {
    const { out, updates } = await run({ id: 'x', ...LIVE[0], subject: 'My own subject', seed_hash: null });
    expect(out.kept).toEqual([`${LIVE[0].event_key}/all`]);
    expect(updates).toEqual([]);
  });
});
