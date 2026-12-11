'use strict';
/**
 * updateProCommissionContent.js — one-off rewrite of LIVE DB content for the
 * 2026-12-11 founder decision: commission on products, courses and memberships
 * is ALL-IN (Meeticulous covers the gateway fee and TDS/TCS from it) and Pro
 * goes 4% -> 6%. Starter stays 12% on those. Appointments are unchanged
 * (Starter 9%, Pro 0% Meeticulous platform commission; gateway fee + TDS/TCS
 * still apply to appointments).
 *
 * Touches only rows listed in EDITS below (blogs.body, bot_faqs.answer), matched by
 * id AND by the exact old text. A row whose text no longer contains the old text
 * (and does not already contain the new text) is REFUSED, never guessed at.
 * Re-running after --apply is a no-op ("already applied").
 *
 * Dry run (default): node scripts/updateProCommissionContent.js
 * Write:             node scripts/updateProCommissionContent.js --apply
 *
 * Apply on ship day, after the all-in money PR's migration v3.252 is live, with the
 * founder's OK. Does NOT touch email_templates (seedEmailTemplates.js overwrites all
 * templates; none matched anyway) or botFaqs.json (the copy PR owns it).
 */

const EVERYTHING = 'Meeticulous covers the gateway fee and TDS/TCS from';

// blogs.body is jsonb: edits run on JSON.stringify(body) (compact, no spaces after
// commas), so table-cell finds are written in that compact form.
const EDITS = [
  // ── blogs ────────────────────────────────────────────────────────────────
  { table: 'blogs', id: '66600882-7780-4910-baf3-a7d252f5b25c', column: 'body', label: 'best-platform-to-sell-digital-products-india', edits: [
    ['Free plan, 12% platform commission on products","₹59.88"',
     'Free plan, 12% platform commission on products, everything included","₹59.88"'],
    ['₹199/month or ₹1,199/year, 4% on products","₹19.96 + plan"',
     '₹199/month or ₹1,199/year, 6% on products, everything included","₹29.94 + plan"'],
    ['Starter: free, with a 9% Meeticulous platform commission on appointments and 12% on products, courses and memberships."',
     'Starter: free, with a 9% Meeticulous platform commission on appointments and 12% on products, courses and memberships, everything included."'],
    ['0% commission on appointments, 4% on products, courses and memberships."',
     `0% Meeticulous platform commission on appointments, 6% on products, courses and memberships, everything included (${EVERYTHING} it)."`],
    ['Pro saves you 8 percentage points (12% minus 4%). ₹199 divided by 8% is about ₹2,490. So past roughly ₹2,500 of product sales',
     'Pro saves you 6 percentage points (12% minus 6%). ₹199 divided by 6% is about ₹3,320. So past roughly ₹3,300 of product sales'],
    ['the break-even drops to about ₹1,250.', 'the break-even drops to about ₹1,670.'],
    ['is 12% on products, courses and memberships. On Pro, at ₹199 a month or ₹1,199 a year, it is 4% on products, courses and memberships.',
     `is 12% on products, courses and memberships. On Pro, at ₹199 a month or ₹1,199 a year, it is 6% on products, courses and memberships. Both are everything included: ${EVERYTHING} that percentage.`],
  ] },
  { table: 'blogs', id: '5559606f-0c8b-462a-9a6d-30fe30224383', column: 'body', label: 'digital-product-ideas-india', edits: [
    ['with 4% commission on products, courses and memberships. Starter is free with a 12% platform commission on products, courses and memberships.',
     `with 6% commission on products, courses and memberships. Starter is free with a 12% platform commission on products, courses and memberships. Both rates are everything included: ${EVERYTHING} them.`],
  ] },
  { table: 'blogs', id: '0bc34221-8061-472e-87b2-f7b40c468f0e', column: 'body', label: 'digital-products', edits: [
    ['it is 0% on appointments and 4% on products, courses and memberships. Buyers pay',
     `it is 0% on appointments and 6% on products, courses and memberships. On products, courses and memberships both rates are everything included: ${EVERYTHING} them. Buyers pay`],
  ] },
  { table: 'blogs', id: '37dcb2a7-8aba-4d6c-bba4-d75d4b0643fd', column: 'body', label: 'get-started-with-meeticulous', edits: [
    ['["Commission on products, courses and memberships","12%","4%"]',
     '["Commission on products, courses and memberships (everything included)","12%","6%"]'],
    ['On both plans, Razorpay', 'On appointments, on both plans, Razorpay'],
    ['where the law requires it. Your Earnings statement',
     `where the law requires it. On products, courses and memberships the commission is everything included: ${EVERYTHING} it. Your Earnings statement`],
  ] },
  { table: 'blogs', id: '0ba3bdbb-780b-47c0-9433-a36749499334', column: 'body', label: 'how-to-create-digital-products', edits: [
    ['and 4% on products, courses and memberships. Using the example above',
     'and 6% on products, courses and memberships, everything included. Using the example above'],
    ['and 4% on Pro is ₹239.20 plus the Pro subscription.',
     `and 6% on Pro is ₹358.80 plus the Pro subscription. Both rates are everything included: ${EVERYTHING} them.`],
    ['Starter takes 12% commission; Pro takes 4% on these sales.',
     'Starter takes 12% commission; Pro takes 6% on these sales, everything included.'],
  ] },
  { table: 'blogs', id: '028f887a-68e4-45af-ba1e-05295d08eafc', column: 'body', label: 'how-to-get-clients-as-a-freelancer', edits: [
    ['and 4% on products, courses and memberships. Guests pay',
     'and 6% on products, courses and memberships, everything included. Guests pay'],
  ] },
  { table: 'blogs', id: '159abaf9-c16e-4dfd-ba5d-891b905c6ffb', column: 'body', label: 'how-to-get-clients-for-digital-marketing', edits: [
    ['and 4% on digital products, courses and memberships if you also sell',
     'and 6% on digital products, courses and memberships, everything included, if you also sell'],
  ] },
  { table: 'blogs', id: '5a48a3fd-bcb9-43b9-b425-d2ab958691a4', column: 'body', label: 'how-to-get-clients-for-web-development', edits: [
    ['and 4% on digital products, courses and memberships. Guests pay',
     'and 6% on digital products, courses and memberships, everything included. Guests pay'],
  ] },
  { table: 'blogs', id: '98943869-a733-483b-87b2-06bf69610eb2', column: 'body', label: 'how-to-get-coaching-clients', edits: [
    ['and 4% on products, courses and memberships. Clients pay',
     'and 6% on products, courses and memberships, everything included. Clients pay'],
  ] },
  { table: 'blogs', id: '2f776a01-e123-4a9b-946c-2bc31b0f61a7', column: 'body', label: 'how-to-get-interior-design-clients', edits: [
    ['and 4% on products, courses and memberships. Guests pay',
     'and 6% on products, courses and memberships, everything included. Guests pay'],
  ] },
  { table: 'blogs', id: '7f23be19-9c26-44e5-a60a-e8f7528334a8', column: 'body', label: 'how-to-market-digital-products', edits: [
    ['with 4% on products. Buyers pay',
     `with 6% on products. Both are everything included: ${EVERYTHING} them. Buyers pay`],
  ] },
  { table: 'blogs', id: 'eee70de0-7e31-4337-8881-63a753c755b0', column: 'body', label: 'how-to-sell-digital-products-online', edits: [
    // ponytail: Starter row already said "9% per sale" (pre-existing error: products are 12%); fixed while here.
    ['Free plan, 9% platform commission per sale',
     'Free plan, 12% on products and courses, everything included (9% on appointments)'],
    ['4% on products and courses (0% on appointments)',
     '6% on products and courses, everything included (0% Meeticulous platform commission on appointments)'],
    ['Pro is ₹199 a month with 4% on products.',
     'Pro is ₹199 a month with 6% on products. Both are everything included.'],
  ] },

  // ── bot_faqs ─────────────────────────────────────────────────────────────
  { table: 'bot_faqs', id: '9aac2293-7b8f-4ceb-b630-815f8f63da3a', column: 'answer', label: 'how much is host+?', edits: [
    ['9% per paid appointment (12% on products, courses and memberships)',
     '9% per paid appointment (12% on products, courses and memberships, everything included)'],
    ['and 4% on products, courses and memberships\n',
     'and 6% on products, courses and memberships, everything included\n'],
  ] },
  { table: 'bot_faqs', id: 'd5e7b58b-b982-4a1a-9f55-99347a13f02d', column: 'answer', label: 'plans pricing', edits: [
    ['per paid appointment (12% on products, courses and memberships).',
     'per paid appointment (12% on products, courses and memberships, everything included).'],
    ['and 4% on products, courses and memberships, the full client CRM',
     'and 6% on products, courses and memberships, everything included; plus the full client CRM'],
    ['Gateway fee and TDS/TCS apply on both plans.',
     `On appointments, the gateway fee and TDS/TCS apply on both plans. On products, courses and memberships the commission is everything included: ${EVERYTHING} it.`],
  ] },
  { table: 'bot_faqs', id: '051083a8-ee1b-4c89-a229-2c901a41b151', column: 'answer', label: 'is it free', edits: [
    ['(12% on products, courses and memberships) keeps it free',
     '(12% on products, courses and memberships, everything included) keeps it free'],
  ] },
];

const count = (s, sub) => s.split(sub).length - 1;

/**
 * Pure: apply [find, replace] pairs to text.
 * Returns { status: 'change'|'applied'|'refuse', text, reason }.
 * - every find must occur exactly once (or be absent with its replace present = already done)
 * - any other state refuses the whole row.
 */
function applyEdits(text, edits) {
  let out = text;
  let changed = 0;
  for (const [find, replace] of edits) {
    if (replace.includes(find)) return { status: 'refuse', text, reason: `replace contains find (not idempotent): ${find}` };
    const n = count(out, find);
    if (n === 1) { out = out.replace(find, () => replace); changed++; continue; }
    if (n === 0 && out.includes(replace)) continue;
    return { status: 'refuse', text, reason: `expected 1 match, found ${n}: ${find}` };
  }
  return changed ? { status: 'change', text: out } : { status: 'applied', text };
}

const snip = (s, i, len) => s.slice(Math.max(0, i - 60), i + len + 60).replace(/\n/g, '\\n');

async function main() {
  require('dotenv').config();
  const apply = process.argv.includes('--apply');
  const { supabaseAdmin } = require('../config/supabase');
  let changes = 0, refused = 0, done = 0;
  for (const row of EDITS) {
    const { data, error } = await supabaseAdmin.from(row.table).select(`id, ${row.column}`).eq('id', row.id).maybeSingle();
    const head = `${row.table}.${row.column} ${row.id} (${row.label})`;
    if (error || !data) { console.log(`REFUSE ${head}: row not found ${error ? error.message : ''}`); refused++; continue; }
    const isJson = typeof data[row.column] !== 'string';
    const before = isJson ? JSON.stringify(data[row.column]) : data[row.column];
    const r = applyEdits(before, row.edits);
    if (r.status === 'refuse') { console.log(`REFUSE ${head}: ${r.reason}`); refused++; continue; }
    if (r.status === 'applied') { console.log(`SKIP   ${head}: already applied`); done++; continue; }
    console.log(`CHANGE ${head}`);
    for (const [find, replace] of row.edits) {
      const i = before.indexOf(find);
      if (i < 0) continue;
      console.log(`  - ${snip(before, i, find.length)}`);
      console.log(`  + ${snip(r.text, r.text.indexOf(replace), replace.length)}`);
    }
    changes++;
    if (apply) {
      const value = isJson ? JSON.parse(r.text) : r.text;
      const { error: upErr } = await supabaseAdmin.from(row.table).update({ [row.column]: value }).eq('id', row.id);
      if (upErr) { console.log(`  ! update failed: ${upErr.message}`); process.exitCode = 1; }
      else console.log('  written');
    }
  }
  console.log(`\n${apply ? 'APPLIED' : 'DRY RUN'}: ${changes} to change, ${done} already applied, ${refused} refused`);
  if (refused) process.exitCode = 1;
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

module.exports = { applyEdits, EDITS };
