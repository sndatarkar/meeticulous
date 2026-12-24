-- v3.278_credit_notes.sql: GST credit notes for refunded bookings (CGST Act s.34).
-- One note per (invoice, refund): the host's commission invoice when commission is
-- reversed, the guest's platform fee invoice when the fee is refunded. Dated the day it is
-- issued; the invoice itself is never changed. Series BAS-CRN, gap-free, per Indian FY.
-- Additive and safe to run twice. The server works without it (refunds go through, no note).
-- Rollback: DROP FUNCTION public.create_credit_note(uuid, text, numeric, numeric, uuid, text);
--           DROP TABLE public.credit_notes;  -- only while it is empty: notes are legal records

CREATE TABLE IF NOT EXISTS public.credit_notes (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number       TEXT UNIQUE NOT NULL,          -- BAS-CRN/26/00001 (16 characters, the GST limit)
  fiscal_year              TEXT NOT NULL,                 -- '26', from the note's own date in IST
  serial                   INT  NOT NULL,
  invoice_id               UUID NOT NULL REFERENCES public.invoices(id),
  original_invoice_number  TEXT NOT NULL,
  original_issued_at       TIMESTAMPTZ NOT NULL,
  source_type              TEXT NOT NULL,                 -- copied from the invoice: 'commission' | 'booking'
  source_id                UUID NOT NULL,                 -- the booking
  refund_id                TEXT NOT NULL,                 -- Razorpay refund id
  recipient_id             UUID,                          -- profile the note is issued to; NULL = guest without an account
  reason                   TEXT,
  payment_id               TEXT,
  buyer_name               TEXT NOT NULL,
  buyer_address            TEXT,
  buyer_state              TEXT,
  buyer_state_code         TEXT,
  buyer_gstin              TEXT,
  buyer_pan                TEXT,
  seller_snapshot          JSONB NOT NULL,
  taxable_value            NUMERIC NOT NULL CHECK (taxable_value >= 0),
  cgst                     NUMERIC NOT NULL DEFAULT 0 CHECK (cgst >= 0),
  sgst                     NUMERIC NOT NULL DEFAULT 0 CHECK (sgst >= 0),
  igst                     NUMERIC NOT NULL DEFAULT 0 CHECK (igst >= 0),
  total                    NUMERIC NOT NULL CHECK (total > 0),
  gst_rate                 NUMERIC(5,4),
  place_of_supply          TEXT,
  sac_code                 TEXT,
  access_token             UUID NOT NULL DEFAULT gen_random_uuid(),
  issued_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (invoice_id, refund_id),
  UNIQUE (fiscal_year, serial),
  CONSTRAINT credit_notes_tax_exclusive_chk CHECK (NOT (igst > 0 AND (cgst > 0 OR sgst > 0))),
  CONSTRAINT credit_notes_tax_sum_chk CHECK (total = taxable_value + cgst + sgst + igst)
);
CREATE INDEX IF NOT EXISTS credit_notes_issued_idx    ON public.credit_notes (issued_at);
CREATE INDEX IF NOT EXISTS credit_notes_source_idx    ON public.credit_notes (source_id);
CREATE INDEX IF NOT EXISTS credit_notes_recipient_idx ON public.credit_notes (recipient_id);

-- Service role only: RLS on, no policy, no browser grants.
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.credit_notes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.credit_notes TO service_role;

-- Mints one note, or returns the one this refund already has. Notes on an invoice never add
-- up to more than the invoice; when nothing is left it returns an empty row and uses no serial.
CREATE OR REPLACE FUNCTION public.create_credit_note(
  p_invoice_id    UUID,
  p_refund_id     TEXT,
  p_taxable       NUMERIC,
  p_gst           NUMERIC,
  p_recipient_id  UUID DEFAULT NULL,
  p_reason        TEXT DEFAULT NULL
) RETURNS public.credit_notes
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv     invoices;
  v_row     credit_notes;
  v_taxable NUMERIC;
  v_gst     NUMERIC;
  v_cgst    NUMERIC := 0;
  v_fy      TEXT := to_char((now() AT TIME ZONE 'Asia/Kolkata') - interval '3 months', 'YY'); -- FY starts in April
  v_serial  INT;
BEGIN
  -- Row lock on the invoice: two calls for the same refund (our request and the Razorpay
  -- webhook) run one after the other, so the second finds the first one's note.
  SELECT * INTO v_inv FROM invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'create_credit_note: no invoice %', p_invoice_id; END IF;

  SELECT * INTO v_row FROM credit_notes WHERE invoice_id = p_invoice_id AND refund_id = p_refund_id;
  IF FOUND THEN RETURN v_row; END IF;

  SELECT least(round(p_taxable, 2), v_inv.taxable_value - coalesce(sum(taxable_value), 0)),
         least(round(p_gst, 2), v_inv.cgst + v_inv.sgst + v_inv.igst - coalesce(sum(cgst + sgst + igst), 0))
    INTO v_taxable, v_gst
    FROM credit_notes WHERE invoice_id = p_invoice_id;
  IF v_taxable + v_gst <= 0 THEN RETURN NULL; END IF;

  -- Same tax head as the invoice, same halves as computeTaxSplit() in invoiceService.js.
  IF v_inv.igst = 0 THEN v_cgst := round(v_gst / 2, 2); END IF;

  INSERT INTO invoice_counters (series, fiscal_year, last_serial) VALUES ('CRN', v_fy, 1)
    ON CONFLICT (series, fiscal_year) DO UPDATE SET last_serial = invoice_counters.last_serial + 1
    RETURNING last_serial INTO v_serial;

  INSERT INTO credit_notes (
    credit_note_number, fiscal_year, serial, invoice_id, original_invoice_number, original_issued_at,
    source_type, source_id, refund_id, recipient_id, reason, payment_id,
    buyer_name, buyer_address, buyer_state, buyer_state_code, buyer_gstin, buyer_pan, seller_snapshot,
    taxable_value, cgst, sgst, igst, total, gst_rate, place_of_supply, sac_code
  ) VALUES (
    'BAS-CRN/' || v_fy || '/' || lpad(v_serial::text, 5, '0'), v_fy, v_serial, v_inv.id, v_inv.invoice_number, v_inv.issued_at,
    v_inv.source_type, v_inv.source_id, p_refund_id, p_recipient_id, p_reason, v_inv.payment_id,
    v_inv.buyer_name, v_inv.buyer_address, v_inv.buyer_state, v_inv.buyer_state_code, v_inv.buyer_gstin, v_inv.buyer_pan, v_inv.seller_snapshot,
    v_taxable, v_cgst, CASE WHEN v_inv.igst = 0 THEN v_gst - v_cgst ELSE 0 END, CASE WHEN v_inv.igst = 0 THEN 0 ELSE v_gst END,
    v_taxable + v_gst,
    -- the invoice's rate: worked out from the note's own rounded paise it can read 17.99%
    coalesce(v_inv.gst_rate, round((v_inv.cgst + v_inv.sgst + v_inv.igst) / nullif(v_inv.taxable_value, 0), 4)),
    v_inv.place_of_supply, v_inv.sac_code
  ) RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_credit_note(uuid, text, numeric, numeric, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_credit_note(uuid, text, numeric, numeric, uuid, text) TO service_role;
