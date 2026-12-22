const sources = {
  profiles: [
    { id: 'u1', email: 'Vendor@x.test', name: 'Vee', phone: '9990001111', role: 'host', plan: 'explorer' },
    { id: 'u2', email: 'guest@x.test',  name: 'Gee', role: 'guest', plan: null },
  ],
  bookings: [
    { guest_email: 'guest@x.test', guest_name: 'Gee', guest_phone: '9991112222', scheduled_at: '2026-05-01T10:00:00Z' },
    { guest_email: 'walkin@x.test', guest_name: 'Walk', guest_phone: '9000000000', scheduled_at: '2026-05-02T10:00:00Z' },
  ],
  product_purchases: [
    { buyer_email: 'buyer@x.test', buyer_name: 'Buy', buyer_phone: '8000000000' },
  ],
};
const upserted = [];
const mockUpsertCalls = []; // row count per upsert request
let mockExisting;
let mockFailTable = null;

// Mimics PostgREST: every read is served through .range() and a single request
// never returns more than 1,000 rows.
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (t) => {
      const q = {
        select: () => q, order: () => q, not: () => q,
        range: (from, to) => {
          if (t === mockFailTable) return Promise.resolve({ data: null, error: new Error('read failed') });
          const all = sources[t] ?? (t === 'contacts' ? mockExisting : []);
          return Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + 1000)), error: null });
        },
        upsert: (rows) => { mockUpsertCalls.push([].concat(rows).length); upserted.push(...[].concat(rows)); return { select: () => Promise.resolve({ data: [].concat(rows), error: null }) }; },
      };
      return q;
    },
  },
  supabase: {},
}));

const contactsService = require('../../services/contactsService');

beforeEach(() => {
  upserted.length = 0;
  mockFailTable = null;
  mockExisting = [
    { id: 'c-old', email: 'guest@x.test', email_suppressed: true, whatsapp_opt_in: false }, // must be preserved
  ];
});

test('dedups by email and unions all three sources', async () => {
  const r = await contactsService.sync();
  const emails = upserted.map((c) => c.email.toLowerCase());
  // vendor@, guest@, walkin@, buyer@ = 4 unique
  expect(new Set(emails).size).toBe(4);
  expect(r.upserted).toBe(4);
});

test('classifies contact_type from source', async () => {
  await contactsService.sync();
  const byEmail = Object.fromEntries(upserted.map((c) => [c.email.toLowerCase(), c]));
  expect(byEmail['vendor@x.test'].contact_type).toBe('vendor');
  expect(byEmail['walkin@x.test'].contact_type).toBe('guest');
  expect(byEmail['buyer@x.test'].contact_type).toBe('buyer');
});

test('captures vendor phone from profiles (enables WhatsApp targeting)', async () => {
  await contactsService.sync();
  const v = upserted.find((c) => c.email.toLowerCase() === 'vendor@x.test');
  expect(v.phone).toBe('9990001111');
  expect(v.contact_type).toBe('vendor');
});

test('preserves existing suppression / opt-out flags', async () => {
  await contactsService.sync();
  const g = upserted.find((c) => c.email.toLowerCase() === 'guest@x.test');
  expect(g.email_suppressed).toBe(true);
  expect(g.whatsapp_opt_in).toBe(false);
});

test('a new contact starts as not opted in; a recorded opt-in is kept', async () => {
  mockExisting.push({ id: 'c-in', email: 'buyer@x.test', email_opt_in: true, whatsapp_opt_in: false });
  await contactsService.sync();
  const by = Object.fromEntries(upserted.map((c) => [c.email, c]));
  expect(by['walkin@x.test']).toMatchObject({ email_opt_in: false, whatsapp_opt_in: false });
  expect(by['vendor@x.test']).toMatchObject({ email_opt_in: false, whatsapp_opt_in: false });
  expect(by['buyer@x.test']).toMatchObject({ email_opt_in: true, whatsapp_opt_in: false });
});

test('preserves opt-outs for contacts past the 1,000-row read cap', async () => {
  // 1,500 filler contacts first, so the opted-out guest sits on the second page.
  mockExisting = Array.from({ length: 1500 }, (_, i) => ({ id: `f${i}`, email: `filler${i}@x.test` }));
  mockExisting.push({ id: 'c-old', email: 'guest@x.test', email_suppressed: true, whatsapp_opt_in: false });
  await contactsService.sync();
  const g = upserted.find((c) => c.email === 'guest@x.test');
  expect(g.id).toBe('c-old');              // existing row matched, not a fresh id
  expect(g.email_suppressed).toBe(true);   // opt-out NOT reset
  expect(g.whatsapp_opt_in).toBe(false);
});

test('large syncs upsert in chunks of 500 (no single giant request)', async () => {
  mockExisting = Array.from({ length: 1200 }, (_, i) => ({ id: `f${i}`, email: `filler${i}@x.test` }));
  sources.profiles.push(...mockExisting.map((c) => ({ id: c.id, email: c.email, role: 'guest' })));
  mockUpsertCalls.length = 0;
  await contactsService.sync();
  sources.profiles.length = 2;
  expect(mockUpsertCalls.every((n) => n <= 500)).toBe(true);
  expect(mockUpsertCalls.reduce((a, b) => a + b, 0)).toBe(upserted.length);
});

test('a failed contacts read aborts the sync instead of resetting consent', async () => {
  mockFailTable = 'contacts';
  await expect(contactsService.sync()).rejects.toThrow('read failed');
  expect(upserted).toHaveLength(0);
});
