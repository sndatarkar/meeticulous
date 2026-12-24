'use strict';
const { seller, isCommissionSource } = require('../config/sellerIdentity');
const { fiscalYearLabel } = require('./invoiceService');
const stateService = require('./stateService');
const { fyLabel, normalizeFyStart } = require('./gst/gstPeriod');
const A = require('./invoiceAssets');

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (iso, timeZone) => { try { return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone }); } catch { return ''; } };

// Short human label for the SAC on the invoice (falls back to the bare code).
const SAC_LABEL = {
  '998314': 'IT design & development services',
  '998315': 'Hosting & IT infrastructure provisioning services',
  '998319': 'Other information technology services',
  '996211': 'Services on a fee/commission basis (retail trade)',
  '998311': 'Management consulting & management services',
};

// Indian rupees → words (paise included), grouped lakh/crore. Best-effort.
function rupeesToWords(amount) {
  const cents = Math.round((Number(amount) || 0) * 100);
  const rupees = Math.floor(cents / 100);
  const paise = cents % 100;
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x) => (x < 20 ? a[x] : (b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '')));
  const three = (x) => { const h = Math.floor(x / 100), r = x % 100; return (h ? a[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : ''); };
  const words = (x) => {
    if (x === 0) return 'Zero';
    let str = '';
    const crore = Math.floor(x / 10000000); x %= 10000000;
    const lakh = Math.floor(x / 100000); x %= 100000;
    const thousand = Math.floor(x / 1000); x %= 1000;
    if (crore) str += words(crore) + ' Crore ';
    if (lakh) str += two(lakh) + ' Lakh ';
    if (thousand) str += two(thousand) + ' Thousand ';
    if (x) str += three(x);
    return str.trim();
  };
  let out = 'Rupees ' + words(rupees);
  if (paise) out += ' and ' + two(paise) + ' Paise';
  return out + ' Only';
}

// Bank row: a real value, or a muted "to be provided" placeholder until the
// founder supplies it (bank details are env/config-driven on the seller).
const bankRow = (k, v) => `<div><span>${esc(k)}</span> ` +
  (v ? `<strong>${esc(v)}</strong></div>` : `<em>to be provided</em></div>`);

// Renders an `invoices` row or, on the same sheet, a `credit_notes` row (v3.278).
function buildTaxInvoiceHTML(inv = {}) {
  const isNote = !!inv.credit_note_number;
  const docName = isNote ? 'Credit Note' : 'Tax Invoice';
  const docNumber = inv.credit_note_number || inv.invoice_number;
  // A note's date and FY are Indian ones: its serial and GST month are.
  const issued = fmtDate(inv.issued_at, isNote ? 'Asia/Kolkata' : undefined);
  const fyText = isNote ? fyLabel(normalizeFyStart(inv.fiscal_year)) : fiscalYearLabel(inv.issued_at);
  // Legal invoicing entity — ALWAYS from seller config (env-overridable). The
  // brand chrome (Meeticulous wordmark, Rupy) is presentation; every
  // legal field below (name, GSTIN, PAN, address, signatory, legalese, bank)
  // binds to this `s` so the registered entity stamped on the invoice stays
  // correct and flips only with the GST registration (SELLER_* env).
  const s = { ...seller, ...(inv.seller_snapshot || {}) };
  const type = inv.source_type;
  const isSub = type === 'subscription';
  const isCom = isCommissionSource(type);
  const isRsf = type === 'reschedule';
  const isPrd = type === 'product';
  const itemDesc = isSub ? 'Meeticulous — subscription plan'
    : isCom ? 'Meeticulous — platform commission'
    : isRsf ? 'Booking reschedule fee'
    : isPrd ? 'Digital product platform fee'
    : 'Booking convenience / platform fee';
  const category = isSub ? 'Subscription' : isCom ? 'Commission' : isRsf ? 'Reschedule fee' : 'Platform fee';

  // Intra (CGST+SGST) vs inter (IGST) — mutually exclusive by construction.
  const intra = Number(inv.igst) === 0 && (Number(inv.cgst) > 0 || Number(inv.sgst) > 0);
  const taxable = Number(inv.taxable_value) || 0;
  const totalGst = Number(inv.cgst || 0) + Number(inv.sgst || 0) + Number(inv.igst || 0);
  // Effective rate — prefer the stored one, else derive it from the amounts.
  const ratePct = inv.gst_rate != null && Number(inv.gst_rate) > 0
    ? Math.round(Number(inv.gst_rate) * 10000) / 100
    : taxable > 0 ? Math.round((totalGst / taxable) * 10000) / 100 : 0;
  const halfPct = Math.round((ratePct / 2) * 100) / 100;
  const fmtPct = (p) => `${Number.isInteger(p) ? p : Number(p.toFixed(2))}%`;
  const taxRow = (label, amount) => `<tr><td>${label}</td><td class="num">${inr(amount)}</td></tr>`;
  const taxRows = intra
    ? taxRow(`CGST @ ${fmtPct(halfPct)}`, inv.cgst) + taxRow(`SGST @ ${fmtPct(halfPct)}`, inv.sgst)
    : taxRow(`IGST @ ${fmtPct(ratePct)}`, inv.igst);

  const posState = stateService.normalizeState(inv.place_of_supply);
  const posLabel = posState ? `${posState.name} (${posState.code})` : (inv.place_of_supply || '—');

  const statusPill = isNote ? 'REVERSED' : isCom ? 'DEDUCTED' : 'PAID';
  const statusMeta = isNote ? `${esc(inv.reason || 'Booking refund')} · ${esc(issued)}`
    : isCom ? `${esc(fmtDate(inv.issued_at))} · from host payout`
    : `Paid ${esc(fmtDate(inv.issued_at))} · Razorpay`;

  // source_id for a reschedule invoice is the reschedule_payments row, not the
  // booking — labelling it "Booking ref" would point auditors at the wrong id.
  const refLabel = isSub ? 'Charge ref' : isRsf ? 'Reschedule ref' : isPrd ? 'Order ref' : 'Booking ref';
  const refId = inv.source_id ? String(inv.source_id).slice(0, 8) : '—';
  const sacLabel = SAC_LABEL[inv.sac_code] || 'Information technology services';

  const note = isNote
    ? `Reduces ${isCom ? 'the platform commission' : 'the platform fee'} and its GST charged on invoice ${inv.original_invoice_number}. A registered recipient reverses any input credit claimed on this amount.`
    : isSub
    ? 'GST is charged on top of the plan price. Computer-generated invoice.'
    : isCom
      ? 'Commission is GST-inclusive: the amount already contains the GST shown. The host claims the GST as input credit.'
      : isRsf
        ? 'The reschedule fee is GST-inclusive: the amount charged already contains the GST shown. Covers rescheduling your booking on Meeticulous.'
        : isPrd
        ? "Covers Meeticulous's platform fee only. The digital product is supplied by the host, who invoices separately if GST-registered."
        : "Covers Meeticulous's platform fee only. The booked service is supplied by the host, who invoices separately if GST-registered.";

  // Secondary legal-identity id: LLPIN for an LLP, else CIN. Labelled accordingly.
  const regId = s.llpin ? ['LLPIN', s.llpin] : s.cin ? ['CIN', s.cin] : null;

  const kv = (k, v) => (v ? `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>` : '');
  const cell = (k, v) => `<div><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`;
  const sellerState = [s.stateName, s.stateCode && `(${s.stateCode})`].filter(Boolean).join(' ');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${docName} ${esc(docNumber)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
 /* Token values from design-system/tokens: the file is self-contained, so they are inlined. */
 :root{
   --maroon:#960D32;--maroon-dark:#7A0A28;--blush:#FFE4EA;--cream:#FBF5F3;--ink:#2B0A14;--dim:#6B524F;
   --rule:#EBDCD9;--row:#F5ECEA;--display:'Bricolage Grotesque',system-ui,sans-serif;
 }
 *{box-sizing:border-box}
 html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body{margin:0;padding:20px 0;background:#E9DFDC;color:var(--ink);font:400 10.5px/1.45 'Poppins',system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
 h1,h2{font-family:var(--display);font-weight:800;margin:0}
 strong{font-weight:600}
 table{width:100%;border-collapse:collapse}
 /* Grows past one page rather than clipping: a cut-off legal field is worse than a second sheet. */
 .sheet{width:210mm;min-height:297mm;margin:0 auto;background:#fff;display:flex;flex-direction:column;overflow-wrap:anywhere}
 .over{display:block;font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--dim)}
 .num{text-align:right;white-space:nowrap}
 .card{border:1px solid var(--rule);border-radius:14px;overflow:hidden}
 .head{border-top:6px solid var(--maroon);border-bottom:1px solid var(--rule);background:var(--blush);padding:18px 28px 16px;display:flex;justify-content:space-between;gap:20px;color:var(--dim)}
 .head strong{color:var(--ink)}
 .logo{display:flex;align-items:center;gap:12px;margin-bottom:6px}
 .logo img{height:24px;display:block}
 .orig{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--rule);border-radius:999px;padding:3px 10px;font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--maroon)}
 .orig i{width:6px;height:6px;border-radius:50%;background:var(--maroon)}
 .doc{text-align:right;flex:none}
 .doc h1{font-size:20px;letter-spacing:-.03em;color:var(--maroon);line-height:1.1;margin-bottom:4px}
 .main{flex:1;padding:16px 28px;display:flex;flex-direction:column;gap:14px}
 .parties{display:grid;grid-template-columns:1fr 1.12fr}
 .parties>div{padding:13px 16px}
 .parties>div+div{border-left:1px solid var(--rule);background:var(--cream)}
 .parties .over{color:var(--maroon);font-size:9.5px;margin-bottom:5px}
 .parties h2{font-size:13.5px;margin-bottom:5px}
 .kv td{padding:2px 0;vertical-align:top;font-weight:600}
 .kv td:first-child{width:112px;padding-right:8px;color:var(--dim);font-weight:500}
 .strip{display:grid;grid-template-columns:1fr 1.5fr .8fr .9fr 1fr;gap:10px;background:var(--cream);border-radius:12px;padding:9px 14px}
 .strip span{display:block;font-size:9px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--dim)}
 .items th{background:var(--blush);color:var(--maroon);font-family:var(--display);font-weight:700;font-size:10px;text-align:left;padding:9px 12px;border-bottom:1px solid var(--rule)}
 .items td{padding:11px 12px;vertical-align:top}
 .items .num{text-align:right}
 .items small{display:block;font-size:9.5px;color:var(--dim)}
 .items tfoot td{background:var(--cream);border-top:1px solid var(--rule);font-weight:700;padding:8px 12px}
 .sum{display:grid;grid-template-columns:1.15fr .85fr;gap:16px}
 .left{display:flex;flex-direction:column;gap:10px}
 .box{padding:10px 14px}
 .pay{background:var(--cream);display:flex;align-items:center;gap:10px}
 .pay .chip{width:36px;height:30px;border-radius:9px;background:var(--blush);display:grid;place-items:center;flex:none}
 .pay .chip img{width:22px}
 .pay small{display:block;font-size:9.8px;color:var(--dim)}
 .pill{margin-left:auto;background:#E7F7EE;color:#0F6A3B;font-size:9.5px;font-weight:700;letter-spacing:.08em;padding:3px 10px;border-radius:999px}
 .words strong{font-family:var(--display);font-weight:700;font-size:11.5px}
 .bank{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;margin-top:3px}
 .bank span,.bank em{color:var(--dim)}
 .tax{display:flex;flex-direction:column;justify-content:space-between}
 .tax td{padding:6px 14px;border-bottom:1px solid var(--row)}
 .tax .num{font-weight:600}
 .tax .sub td{background:var(--cream);font-weight:700}
 .grand{background:var(--maroon);color:#fff;padding:11px 14px;display:flex;align-items:baseline;justify-content:space-between;font-family:var(--display);font-weight:700;font-size:12px}
 .grand strong{font-weight:800;font-size:17px;letter-spacing:-.02em}
 .sign{display:grid;grid-template-columns:1.35fr .65fr;gap:16px;align-items:center;padding:11px 14px;font-size:9.6px;color:var(--dim)}
 .sign p{margin:0 0 5px}.sign p:last-child{margin:0}
 .sign strong{color:var(--ink)}
 .sig{border-left:1px solid var(--rule);padding-left:14px;text-align:right}
 .sig img{height:54px;display:block;margin:0 0 4px auto}
 .sig strong{display:block;font-size:10.5px}
 .foot{background:var(--maroon-dark);color:var(--blush);padding:13px 28px;display:flex;align-items:center;justify-content:space-between;gap:20px;font-size:9.4px;break-inside:avoid}
 .foot strong{color:#fff}
 .foot div+div{display:flex;align-items:center;gap:10px;flex:none}
 .foot .rupy{width:32px}.foot .wm{height:18px}
 @page{size:A4 portrait;margin:0}
 @media print{body{background:#fff;padding:0}}
</style></head>
<body><main class="sheet">
 <header class="head">
   <div>
     <div class="logo"><img src="${A.WORDMARK}" alt="Meeticulous"><span class="orig"><i></i>Original for Recipient</span></div>
     Operated by <strong>${esc(s.legalName)}</strong>
   </div>
   <div class="doc">
     <h1>${docName.toUpperCase()}</h1>
     <div>${isNote ? 'Credit Note' : 'Invoice'} No: <strong>${esc(docNumber)}</strong></div>
     <div>Date of Issue: <strong>${esc(issued)}</strong></div>
     ${isNote ? `<div>Against Invoice: <strong>${esc(inv.original_invoice_number)}</strong> dated <strong>${esc(fmtDate(inv.original_issued_at))}</strong></div>` : ''}
     <div>${esc(refLabel)}: <strong>${esc(refId)}</strong></div>
   </div>
 </header>

 <div class="main">
   <section class="card parties">
     <div>
       <span class="over">Billed To (Recipient)</span>
       <h2>${esc(inv.buyer_name)}</h2>
       <table class="kv">
         ${kv('Customer GSTIN', inv.buyer_gstin || 'Unregistered (B2C)')}
         ${kv('Address', inv.buyer_address)}
         ${kv('Place of Supply', posLabel)}
       </table>
     </div>
     <div>
       <span class="over">Billed From / Supplied by</span>
       <h2>${esc(s.legalName)}</h2>
       <table class="kv">
         ${kv('Supplier GSTIN', s.gstin)}
         ${kv('PAN', s.pan)}
         ${regId ? kv(regId[0], regId[1]) : ''}
         ${kv('Address', s.address)}
         ${kv('State & Code', sellerState)}
         ${kv('Contact', [s.email, s.phone].filter(Boolean).join(' · '))}
       </table>
     </div>
   </section>

   <section class="card strip">
     ${cell('Document', isNote ? 'CRN (Credit Note)' : 'INV (Tax Invoice)')}
     ${cell('Category', `${inv.buyer_gstin ? 'B2B' : 'B2C'} · ${category}`)}
     ${cell('SAC / HSN', inv.sac_code)}
     ${cell('Fiscal Year', fyText)}
     ${cell('Reverse Charge', 'No')}
   </section>

   <section class="card">
     <table class="items">
       <thead><tr><th>Sr</th><th>Description of Supply</th><th>SAC</th><th class="num">Qty</th><th class="num">Unit Price</th><th class="num">Taxable Value</th></tr></thead>
       <tbody><tr>
         <td>1.</td>
         <td><strong>${esc(itemDesc)}</strong><small>SAC ${esc(inv.sac_code)} — ${esc(sacLabel)}</small></td>
         <td>${esc(inv.sac_code)}</td><td class="num">1</td><td class="num">${inr(inv.taxable_value)}</td><td class="num"><strong>${inr(inv.taxable_value)}</strong></td>
       </tr></tbody>
       <tfoot><tr><td colspan="5" class="num">Net Taxable Subtotal</td><td class="num">${inr(inv.taxable_value)}</td></tr></tfoot>
     </table>
   </section>

   <section class="sum">
     <div class="left">
       <div class="card box pay">
         <span class="chip"><img src="${A.PAYMENT}" alt=""></span>
         <div><strong>Payment ref ${esc(inv.payment_id || '—')}</strong><small>${statusMeta}</small></div>
         <span class="pill">${statusPill}</span>
       </div>
       <div class="card box words"><span class="over">${isNote ? 'Credit' : 'Invoice'} Total in Words</span><strong>${esc(rupeesToWords(inv.total))}</strong></div>
       ${isNote ? '' : `<div class="card box"><span class="over">Bank Details</span>
         <div class="bank">
           ${bankRow('Bank', s.bankName)}
           ${bankRow('A/C No.', s.bankAccount)}
           ${bankRow('IFSC', s.bankIfsc)}
           ${bankRow('Branch', s.bankBranch)}
         </div>
       </div>`}
     </div>
     <div class="card tax">
       <table>
         ${taxRow('Taxable Value', inv.taxable_value)}
         ${taxRows}
         <tr class="sub"><td>Total GST</td><td class="num">${inr(totalGst)}</td></tr>
       </table>
       <div class="grand"><span>${isNote ? 'Credit' : 'Invoice'} Total (INR)</span><strong>${inr(inv.total)}</strong></div>
     </div>
   </section>

   <section class="card sign">
     <div>
       <p>${esc(note)}</p>
       <p><strong>${esc(s.legalName)}</strong> is solely responsible for this supply and for issuing this ${isNote ? 'credit note' : 'invoice'}. Issued under ${isNote ? 'section 34' : 'the provisions'} of the CGST Act, 2017.</p>
       <p>Certified that the particulars given above are true and correct.</p>
     </div>
     <div class="sig"><img src="${A.SIGNATURE}" alt="Authorised Signatory"><strong>Authorised Signatory</strong>For ${esc(s.legalName)}</div>
   </section>
 </div>

 <footer class="foot">
   <div>
     <strong>Details of Platform / ECO under GST — ${esc(s.legalName)} (operating Meeticulous)</strong><br>
     ${esc(s.address)}<br>
     GSTIN: <strong>${esc(s.gstin)}</strong> · PAN: <strong>${esc(s.pan)}</strong> · ${esc(s.website || 'meeticulous.com')}
   </div>
   <div><img class="rupy" src="${A.RUPY}" alt="Rupy"><img class="wm" src="${A.WORDMARK_INVERSE}" alt="Meeticulous"></div>
 </footer>
</main>
<script>window.onload=function(){setTimeout(function(){window.print&&window.print()},350)}</script>
</body></html>`;
}

module.exports = { buildTaxInvoiceHTML };
