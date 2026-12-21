// Product checkout on WhatsApp, as in booking (2026-12-18):
//   - otpStore.verifyContact: the code is keyed on the phone; an email-keyed code
//     from an older screen still works, but a wrong phone code is never retried
//     on the email (that would hand out extra attempts).
//   - notifyProductWhatsApp: buyer link + host sale alert, with the param order
//     docs/aisensy-template-spec.md promises the AiSensy templates.
const rows = new Map(); // `${email}|${type}` -> row
const chain = () => {
  const q = { filters: {} };
  q.select = () => q;
  q.eq = (k, v) => { q.filters[k] = v; return q; };
  q.maybeSingle = async () => ({ data: rows.get(`${q.filters.email}|${q.filters.type}`) || null, error: null });
  q.delete = () => { q.del = true; return q; };
  q.update = (patch) => { q.patch = patch; return q; };
  q.then = (res) => {
    const key = `${q.filters.email}|${q.filters.type}`;
    if (q.del) rows.delete(key);
    else if (q.patch && rows.has(key)) Object.assign(rows.get(key), q.patch);
    return Promise.resolve({ error: null }).then(res);
  };
  return q;
};
const hostRow = { name: 'Shubham Datarkar', email: 'host@x.com', phone: '+919800000000' };
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (t) => (t === 'profiles'
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: hostRow }) }) }) }
      : chain()),
  },
}));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(async () => ({})) }));

const bcrypt = require('bcryptjs');
const otpStore = require('../../utils/otpStore');
const NotificationEngine = require('../../services/notificationEngine');
const { notifyProductWhatsApp } = require('../../utils/productEmail');

const future = () => new Date(Date.now() + 600000).toISOString();
const put = async (key, otp) => rows.set(`${key}|booking`, {
  email: key, type: 'booking', otp_hash: await bcrypt.hash(otp, 4), attempts: 0, expires_at: future(),
});

beforeEach(() => { rows.clear(); NotificationEngine.send.mockClear(); });

describe('otpStore.verifyContact', () => {
  test('a phone-keyed code passes (send-otp got the phone)', async () => {
    await put('+919876543210', '123456');
    expect(await otpStore.verifyContact({ email: 'b@x.com', phone: '+91 98765 43210', otp: '123456' })).toEqual({ valid: true });
  });

  test('no phone code: falls back to the email-keyed code of an older screen', async () => {
    await put('b@x.com', '654321');
    expect(await otpStore.verifyContact({ email: 'B@x.com', phone: '+919876543210', otp: '654321' })).toEqual({ valid: true });
  });

  test('a wrong phone code is not retried on the email', async () => {
    await put('+919876543210', '123456');
    await put('b@x.com', '000000');
    const r = await otpStore.verifyContact({ email: 'b@x.com', phone: '+919876543210', otp: '000000' });
    expect(r.valid).toBe(false);
    expect(rows.has('b@x.com|booking')).toBe(true); // the email code was never touched
  });

  test('no phone at all: the email key', async () => {
    await put('b@x.com', '111111');
    expect(await otpStore.verifyContact({ email: 'b@x.com', otp: '111111' })).toEqual({ valid: true });
  });
});

describe('notifyProductWhatsApp', () => {
  const product = { id: 'p1', host_id: 'h1', title: 'The Playbook', profiles: { username: 'snd', name: 'Shubham Datarkar' } };

  test('paid: buyer link on WhatsApp + host sale alert, params in template order', async () => {
    await notifyProductWhatsApp({ product, buyer: { name: 'Riya Sharma', phone: '+919876543210' }, downloadToken: 'tok', isFree: false, amount: 499 });
    const [buyer, host] = NotificationEngine.send.mock.calls.map((c) => c[0]);
    expect(buyer.event).toBe('PRODUCT_DOWNLOAD_READY');
    expect(buyer.data.email).toBeUndefined(); // the link email is sent separately
    expect(buyer.data.templateParams).toEqual(['Riya', 'The Playbook', 'Shubham Datarkar', expect.stringMatching(/\/snd\/products\/p1\?dl=tok$/)]);
    expect(host.event).toBe('PRODUCT_SOLD_VENDOR');
    expect(host.data.phone).toBe('+919800000000');
    expect(host.data.templateParams).toEqual(['Shubham', 'Riya Sharma', 'The Playbook', '₹499', expect.stringMatching(/\/dashboard\/products$/)]);
    expect(host.data.recipientUserId).toBe('h1');
    expect(host.data.emailData).toMatchObject({ headline: 'A new sale', action: 'bought', price_note: '', status_label: 'New sale', is_paid: '1', list_noun: 'sale' });
  });

  test('a new free download is worded as a download, not a sale', async () => {
    await notifyProductWhatsApp({ product, buyer: { name: 'Riya' }, downloadToken: 'tok', isFree: true });
    const [host] = NotificationEngine.send.mock.calls.map((c) => c[0]);
    expect(host.data.emailData).toMatchObject({ headline: 'A new download', action: 'downloaded', price_note: ' for free', list_noun: 'download', amount: 'free' });
  });

  test('a re-sent free link skips the host alert; no phone skips the buyer WhatsApp', async () => {
    await notifyProductWhatsApp({ product, buyer: { name: 'Riya' }, downloadToken: 'tok', isFree: true, alertHost: false });
    expect(NotificationEngine.send).not.toHaveBeenCalled();
  });

  test('never throws', async () => {
    NotificationEngine.send.mockRejectedValueOnce(new Error('down'));
    await expect(notifyProductWhatsApp({ product, buyer: { phone: '+919876543210' }, downloadToken: 't' })).resolves.toBeUndefined();
  });
});

describe('PRODUCT_SOLD_VENDOR email (config/emailTemplates.js)', () => {
  const { renderEmail } = require('../../services/email/communicationEngine');
  const TT = require('../../config/emailTemplates');
  const tpl = (Array.isArray(TT) ? TT : TT.TEMPLATES).find((t) => t.event_key === 'PRODUCT_SOLD_VENDOR');
  const sent = async (isFree) => {
    await notifyProductWhatsApp({ product, buyer: { name: 'Riya Sharma' }, downloadToken: 't', isFree, amount: 499 });
    return NotificationEngine.send.mock.calls.find((c) => c[0].event === 'PRODUCT_SOLD_VENDOR')[0].data.emailData;
  };
  const product = { id: 'p1', host_id: 'h1', title: 'The Playbook', profiles: { username: 'snd', name: 'Shubham Datarkar' } };

  test('is on the new transactional design (light only), not the old layout', () => {
    expect(tpl.html_content).toMatch(/^<!--mt:\{"family":"transactional"/);
  });

  test.each([[false, 'Riya Sharma bought The Playbook', /New sale/, /₹499/], [true, 'Riya Sharma downloaded The Playbook', /New download/, /for free/]])(
    'isFree=%s renders every field', async (isFree, subject, label, money) => {
      const r = renderEmail(tpl, { data: await sent(isFree), settings: {}, audience: 'vendor' });
      expect(r.missing).toEqual([]);
      expect(r.subject).toBe(subject);
      expect(r.html).toMatch(label);
      expect(r.html).toMatch(money);
      expect(r.html).not.toMatch(isFree ? /sale is listed/ : /download is listed/);
    });
});
