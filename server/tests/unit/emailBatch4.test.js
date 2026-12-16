/**
 * Batch 4 of the email redesign: 22 community and festival emails, the real threads behind
 * the weekly threads email, and the customer emails sent outside the template system.
 */
'use strict';

const mockTables = {};
const mockCalls = [];
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (t) => {
      const c = {};
      for (const m of ['select', 'eq', 'gt', 'gte', 'not', 'in', 'order', 'limit', 'maybeSingle']) c[m] = jest.fn((...a) => { mockCalls.push([t, m, ...a]); return c; });
      c.then = (res, rej) => Promise.resolve({ data: mockTables[t] ?? null, error: null }).then(res, rej);
      return c;
    },
  },
  supabase: {},
}));

const TEMPLATES = require('../../config/emailTemplates');
const { readDesign } = require('../../services/email/emailShells');
const { renderEmail, isMarketing } = require('../../services/email/communicationEngine');
const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');
const { renderDirect, DIRECT } = require('../../services/email/directEmails');
const { hotThreadData } = require('../../services/community/hotThreads');

// Every {{field}} each email used before, minus the inline unsubscribe link (now in the footer).
const OLD_FIELDS = require('./email-batch4-fields.json');
const BATCH_4 = Object.keys(OLD_FIELDS);
const tpl = (key) => TEMPLATES.find((t) => t.event_key === key);
const render = (key, data = {}) => renderEmail(tpl(key), { data: { ...fixtures, ...data }, user, settings });

test('every template in the system now uses a new design', () => {
  expect(BATCH_4).toHaveLength(22);
  expect(TEMPLATES.filter((t) => !readDesign(t.html_content)).map((t) => t.event_key)).toEqual([]);
});

describe.each(BATCH_4)('%s', (key) => {
  test('uses its approved family and keeps every old detail', () => {
    const t = tpl(key);
    expect(readDesign(t.html_content)?.opts.family).toBe(key.startsWith('COMMUNITY_') ? 'community' : 'lifecycle');
    const all = [t.subject, t.preview_text, t.html_content, t.cta_label, t.cta_url, JSON.stringify(readDesign(t.html_content)?.opts)].join(' ');
    expect(OLD_FIELDS[key].filter((f) => !new RegExp(`\\{\\{\\s*${f}\\s*\\}\\}|"key":"${f}"`).test(all))).toEqual([]);
  });

  test('is safe to send', () => {
    const { subject, html, missing } = render(key);
    expect(missing).toEqual([]);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"/);
    expect(html).not.toMatch(/<svg/i);
    expect(subject + html).not.toContain('—');
    expect((html.match(/>Unsubscribe</g) || []).length).toBe(isMarketing(key) ? 1 : 0);
  });
});

test('every community email with an unsubscribe link is stopped by it; a removal notice always sends', () => {
  for (const key of BATCH_4.filter((k) => k.startsWith('COMMUNITY_'))) expect(isMarketing(key)).toBe(key !== 'COMMUNITY_CONTENT_REMOVED');
});

test('a reply on an untitled post shows no empty "On:" line', () => {
  expect(render('COMMUNITY_REPLY').html).toContain('On: ');
  expect(render('COMMUNITY_REPLY', { thread_title: '' }).html).not.toContain('On: ');
});

describe('weekly threads', () => {
  const post = (n, o = {}) => ({ slug: `s${n}`, title: `Thread ${n}`, author_id: `a${n}`, like_count: n, comment_count: 9 - n, admin_note: null, ...o });
  const author = (n, o = {}) => ({ id: `a${n}`, is_host: true, is_banned: false, name: `Host ${n}`, ...o });
  beforeEach(() => { mockCalls.length = 0; });

  test('real titles, authors, counts and links', async () => {
    mockTables.community_posts = [post(1), post(2), post(3), post(4)];
    mockTables.profiles = [author(1), author(2, { is_host: false, first_name: 'Riya', name: 'Riya Sharma' }), author(3), author(4)];
    const d = await hotThreadData();
    expect(d).toMatchObject({ hot1_title: 'Thread 1', hot1_author: 'Host 1', hot1_likes: '1', hot1_replies: '8', hot2_author: 'Riya' });
    expect(d.hot3_url).toMatch(/\/community\/t\/s3$/);
    expect(Object.keys(d)).toHaveLength(15);
  });

  test('members-only posts are never asked for', async () => {
    mockTables.community_posts = [];
    await hotThreadData();
    expect(mockCalls).toContainEqual(['community_posts', 'eq', 'audience', 'public']);
    expect(mockCalls).toContainEqual(['community_posts', 'eq', 'status', 'visible']);
  });

  test.each([
    ['a quiet week', [post(1), post(2)], [author(1), author(2)]],
    ['seeded demo threads', [post(1), post(2), post(3, { admin_note: 'demo-seed' })], [author(1), author(2), author(3)]],
    ['a banned author', [post(1), post(2), post(3)], [author(1), author(2), author(3, { is_banned: true })]],
  ])('%s → no email instead of gaps', async (_n, posts, authors) => {
    mockTables.community_posts = posts; mockTables.profiles = authors;
    expect(await hotThreadData()).toBeNull();
  });
});

describe('emails outside the template system', () => {
  const data = {
    link: 'https://meeticulous.com/x?dl=a&b=1', product_title: 'Pricing <kit>', seller_name: 'Aastha Rao', thanks_line: 'Thank you for your purchase.',
    guest_name: 'Naman', service_name: 'Career chat', booking_label: 'Career chat on 18 Dec', refund_text: 'a full refund',
    invoice_number: 'MT-1', otp: '131289', reference: 'CHAT-8F92AB', reply_text: 'Hi <b>there</b>\nSecond line',
  };
  test.each(Object.keys(DIRECT))('%s is on the design and safe to send', async (key) => {
    const { subject, html } = await renderDirect(key, data);
    expect(subject + html).not.toMatch(/\{\{|\}\}|undefined|href="#"|<svg|—/);
    expect(html).toContain('content="light only"');
    expect(html).toMatch(/Rajmudra Media LLP, .*\b\d{6}, India/);
    expect(html).not.toMatch(/Unsubscribe|em-mascot/);
  });

  test('the download email keeps its link, limits and seller', async () => {
    const { html } = await renderDirect('PRODUCT_DOWNLOAD', data);
    expect(html).toContain('href="https://meeticulous.com/x?dl=a&amp;b=1"');
    expect(html).toMatch(/24 hours and up to 3 downloads/);
    expect(html).toContain('Pricing &lt;kit&gt;');
    expect((await renderDirect('PRODUCT_DOWNLOAD', { ...data, seller_name: '' })).html).not.toContain('Seller');
  });

  test('a support reply keeps its line breaks and is shown as text', async () => {
    const { html } = await renderDirect('SUPPORT_CHAT_REPLY', data);
    expect(html).toContain('Hi &lt;b&gt;there&lt;/b&gt;<br>Second line');
  });

  test('a typo in the key fails loudly', async () => {
    await expect(renderDirect('NOPE')).rejects.toThrow(/unknown direct email/);
  });
});
