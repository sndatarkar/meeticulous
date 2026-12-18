/**
 * tests/unit/crmCap.test.js
 *
 * Free (Starter) hosts get a CAPPED CRM view — their N most-recent clients (N from
 * limits.crm, passed through as maxClients). Paid plans / admin callers pass -1
 * (unlimited). The cap must keep the MOST-recent N and report a matching total so
 * pagination doesn't page into hidden clients.
 */
let mockBookings = [];
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const data = table === 'bookings' ? mockBookings : []; // no persisted crm_customers rows
      const b = { select: () => b, eq: () => b, in: () => b, then: (res) => res({ data, error: null }) };
      return b;
    },
  },
}));

const { listClients } = require('../../services/crmService');

const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86400000).toISOString();
const paid = (name, phone, whenDaysAgo) => ({
  id: `${name}-${whenDaysAgo}`, guest_name: name, guest_phone: phone, customer_total: 500,
  status: 'completed', payment_status: 'paid', scheduled_at: daysAgo(whenDaysAgo),
});

describe('crmService.listClients — free-plan cap (maxClients)', () => {
  beforeEach(() => {
    mockBookings = [paid('Old', '9000000001', 90), paid('Mid', '9000000002', 30), paid('New', '9000000003', 5)];
  });

  test('maxClients=2 keeps the 2 MOST-recent clients; total reflects the cap', async () => {
    const { clients, total } = await listClients('host1', { maxClients: 2 });
    expect(total).toBe(2);
    expect(clients.map((c) => c.name)).toEqual(['New', 'Mid']); // recency desc, Old dropped
    expect(clients.map((c) => c.name)).not.toContain('Old');
  });

  test('maxClients=-1 (paid / admin) returns everyone', async () => {
    const { clients, total } = await listClients('host1', { maxClients: -1 });
    expect(total).toBe(3);
    expect(clients.map((c) => c.name).sort()).toEqual(['Mid', 'New', 'Old']);
  });
});

// Pricing v2 §4 item 2: on Starter the CRM shows only the last 4 digits; the full
// number in the client list / export is Pro-only.
describe('crmService.listClients — maskPhones', () => {
  beforeEach(() => {
    mockBookings = [paid('New', '+91 90000 00003', 5)];
  });
  test('masked to the last 4 digits when maskPhones is set', async () => {
    const { clients } = await listClients('host1', { maxClients: 50, maskPhones: true });
    expect(clients[0].phone).toBe('•••••• 0003');
  });
  test('full number otherwise (Pro)', async () => {
    const { clients } = await listClients('host1', { maxClients: -1 });
    expect(clients[0].phone).not.toMatch(/•/);
    expect(clients[0].phone).toMatch(/0003$/);
  });
});

// Audit B / F3: the cap is applied BEFORE search / filter, and a masked row never
// carries the phone number in its customer_key.
describe('crmService.listClients — cap holds on search, filter and keys', () => {
  test('search cannot reach clients beyond the cap', async () => {
    mockBookings = [paid('Old', '9000000001', 300), paid('New', '9000000002', 1)];
    const out = await listClients('h1', { q: 'old', maxClients: 1, maskPhones: true });
    expect(out.clients).toHaveLength(0);
  });

  test('lapsed filter stays inside the cap', async () => {
    // Old: two paid bookings long ago, no upcoming → lapsed, but outside a cap of 1.
    mockBookings = [paid('Old', '9000000001', 300), paid('Old', '9000000001', 200), paid('New', '9000000002', 1)];
    const out = await listClients('h1', { filter: 'lapsed', maxClients: 1, maskPhones: true });
    expect(out.clients).toHaveLength(0);
    const pro = await listClients('h1', { filter: 'lapsed', maxClients: -1 });
    expect(pro.clients.map((c) => c.name)).toEqual(['Old']);
  });

  test('masked rows carry an opaque key, never the phone', async () => {
    mockBookings = [paid('Old', '9000000001', 300), paid('New', '9000000002', 1)];
    const out = await listClients('h1', { maxClients: 5, maskPhones: true });
    expect(out.clients).toHaveLength(2);
    for (const c of out.clients) {
      expect(c.customer_key).toMatch(/^h:/);
      expect(c.customer_key).not.toMatch(/\d{10}/);
    }
  });

  test('last-4 search still works when masked', async () => {
    mockBookings = [paid('Old', '9000000001', 300), paid('New', '9000000002', 1)];
    const out = await listClients('h1', { q: '0002', maxClients: 5, maskPhones: true });
    expect(out.clients.map((c) => c.name)).toEqual(['New']);
  });

  test('Pro (maxClients -1) keeps real keys', async () => {
    mockBookings = [paid('New', '9000000002', 1)];
    const out = await listClients('h1', { maxClients: -1 });
    expect(out.clients[0].customer_key).toBe('p:9000000002');
  });
});

describe('crmService.listClients — stable cut point', () => {
  test('clients with the same last booking time are ordered the same way every call', async () => {
    const same = daysAgo(3);
    const at = (name, phone) => ({ ...paid(name, phone, 3), scheduled_at: same });
    mockBookings = [at('B', '9000000002'), at('A', '9000000001')];
    const one = await listClients('h1', { maxClients: 1 });
    mockBookings = [at('A', '9000000001'), at('B', '9000000002')];
    const two = await listClients('h1', { maxClients: 1 });
    expect(one.clients[0].name).toBe(two.clients[0].name);
  });
});
