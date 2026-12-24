/**
 * create_credit_note() against a REAL Postgres: serials, one note per refund, and the cap
 * at what was invoiced live in SQL, so a mock cannot prove them.
 *
 * Skips without DATABASE_URL_TEST (see intelStore.test.js for a local container).
 */
const fs = require('fs');
const path = require('path');

const URL = process.env.DATABASE_URL_TEST;
const describeDb = URL ? describe : describe.skip;
const migration = (f) => fs.readFileSync(path.join(__dirname, '..', '..', 'migrations', f), 'utf8');

describeDb('credit notes (real Postgres)', () => {
  let db;
  const HOST = '11111111-1111-4111-8111-111111111111';
  const BOOKING = '22222222-2222-4222-8222-222222222222';
  const RATE = 0.18;

  const invoice = async (over = {}) => {
    const row = {
      invoice_number: `BAS-COM/26/${Math.random()}`, series: 'COM', fiscal_year: '26', serial: 1, source_type: 'commission',
      source_id: BOOKING, payment_id: 'pay_1', buyer_name: 'Asha', buyer_address: 'Nagpur', buyer_state: 'Maharashtra',
      buyer_state_code: '27', buyer_gstin: '27ABCDE1234F1Z5', seller_snapshot: { legalName: 'Seller' },
      taxable_value: 76.27, cgst: 0, sgst: 0, igst: 13.73, total: 90, gst_rate: RATE, place_of_supply: '27', sac_code: '998314', ...over,
    };
    const cols = Object.keys(row);
    const { rows } = await db.query(
      `INSERT INTO invoices (${cols}) VALUES (${cols.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(row),
    );
    return rows[0];
  };
  const mint = async (inv, refund, taxable, gst) => (await db.query(
    'SELECT * FROM create_credit_note($1, $2, $3, $4, $5, $6)', [inv.id, refund, taxable, gst, HOST, 'Booking refund'],
  )).rows[0];
  const lastSerial = async () => Number((await db.query("SELECT last_serial FROM invoice_counters WHERE series = 'CRN'")).rows[0]?.last_serial || 0);

  beforeAll(async () => {
    const { Client } = require('pg');
    db = new Client({ connectionString: URL });
    await db.connect();
    for (const role of ['anon', 'authenticated', 'service_role']) {
      await db.query(`DO $$ BEGIN CREATE ROLE ${role} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
    }
    await db.query(`
      DROP TABLE IF EXISTS credit_notes, invoices, invoice_counters, bookings, profiles CASCADE;
      CREATE TABLE profiles (id uuid PRIMARY KEY);
      CREATE TABLE bookings (id uuid PRIMARY KEY);
    `);
    await db.query(migration('v3.67_gst_invoicing.sql'));
    await db.query(migration('v3.118_invoice_gst_rate_reconcile.sql'));
    await db.query(migration('v3.278_credit_notes.sql'));
    await db.query(migration('v3.278_credit_notes.sql')); // safe to run twice
  }, 60_000);

  beforeEach(() => db.query('TRUNCATE credit_notes, invoices, invoice_counters CASCADE'));
  afterAll(async () => { if (db) await db.end(); });

  test('copies the invoice parties and tax head, and dates the note today', async () => {
    const inv = await invoice();
    const cn = await mint(inv, 'rfnd_1', 38.14, 6.86);
    expect(cn).toMatchObject({
      serial: 1, invoice_id: inv.id, original_invoice_number: inv.invoice_number, source_type: 'commission', source_id: BOOKING,
      recipient_id: HOST, refund_id: 'rfnd_1', buyer_name: 'Asha', buyer_gstin: '27ABCDE1234F1Z5', place_of_supply: '27',
      sac_code: '998314', taxable_value: '38.14', cgst: '0', sgst: '0', igst: '6.86', total: '45.00',
    });
    expect(cn.credit_note_number).toMatch(/^BAS-CRN\/\d\d\/00001$/);
    expect(cn.credit_note_number.length).toBeLessThanOrEqual(16); // GST limit
    expect(Math.abs(new Date(cn.issued_at) - Date.now())).toBeLessThan(3600e3);
  });

  test('an invoice with CGST and SGST gets both back, to the paisa', async () => {
    const inv = await invoice({ cgst: 6.87, sgst: 6.86, igst: 0 });
    const full = await mint(inv, 'rfnd_1', 76.27, 13.73);
    expect([full.cgst, full.sgst, full.igst].map(Number)).toEqual([6.87, 6.86, 0]);
  });

  test('an old invoice with no stored rate: the note still carries the invoice rate', async () => {
    const cn = await mint(await invoice({ gst_rate: null }), 'rfnd_1', 38.14, 6.86);
    expect(Number(cn.gst_rate)).toBe(RATE);
  });

  test('the same refund twice: same note, no serial used', async () => {
    const inv = await invoice();
    const first = await mint(inv, 'rfnd_1', 38.14, 6.86);
    const again = await mint(inv, 'rfnd_1', 38.14, 6.86);
    expect(again.id).toBe(first.id);
    expect(await lastSerial()).toBe(1);
  });

  test('one series for every kind of invoice, with no gap', async () => {
    const a = await mint(await invoice(), 'rfnd_1', 38.14, 6.86);
    const b = await mint(await invoice({ source_type: 'booking', invoice_number: 'BAS-BKG/26/00001', taxable_value: 8.47, igst: 1.53, total: 10 }), 'rfnd_1', 8.47, 1.53);
    expect([a.serial, b.serial]).toEqual([1, 2]);
  });

  test('notes never add up to more than the invoice; nothing left means no note and no serial', async () => {
    const inv = await invoice();
    await mint(inv, 'rfnd_1', 38.14, 6.86);
    const rest = await mint(inv, 'rfnd_2', 76.27, 13.73);
    expect([rest.taxable_value, rest.igst, rest.total].map(Number)).toEqual([38.13, 6.87, 45]);
    const none = await mint(inv, 'rfnd_3', 76.27, 13.73);
    expect(none.id).toBeNull();
    expect(await lastSerial()).toBe(2);
  });

  test('an unknown invoice is an error, not an empty note', async () => {
    await expect(mint({ id: HOST }, 'rfnd_1', 1, 0.18)).rejects.toThrow(/invoice/);
  });

  test('browser roles can neither read notes nor mint them', async () => {
    const { rows: [r] } = await db.query(`SELECT
      has_table_privilege('anon', 'credit_notes', 'SELECT') AS a, has_table_privilege('authenticated', 'credit_notes', 'SELECT') AS b,
      has_function_privilege('anon', 'create_credit_note(uuid,text,numeric,numeric,uuid,text)', 'EXECUTE') AS c,
      has_function_privilege('authenticated', 'create_credit_note(uuid,text,numeric,numeric,uuid,text)', 'EXECUTE') AS d,
      (SELECT relrowsecurity FROM pg_class WHERE relname = 'credit_notes') AS rls`);
    expect(r).toEqual({ a: false, b: false, c: false, d: false, rls: true });
  });
});
