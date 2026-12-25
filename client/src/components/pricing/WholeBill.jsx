import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE, ALL_IN_NO_PAN, TOPMATE_BILL } from "../../data/allIn";
import { TOPMATE_FEES } from "../../data/competitors";
import { ALL_IN_EXAMPLE, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL, PRICES, STARTER_COMMISSION_PCT } from "../../data/plans";
import { getPricingRegion } from "../../lib/pricingRegion";

const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const PRICE = inr(ALL_IN_EXAMPLE.price);
const COVERED = ["Commission", "GST on our fees", "Payment charge", "TDS", "TCS"];
const TOPMATE_LINES = [
  ["Commission", `${TOPMATE_BILL.pct} of the sale`, TOPMATE_BILL.commission],
  ["GST", `${TOPMATE_BILL.gstPct} on that commission`, TOPMATE_BILL.gst],
  ["Payment charge", "What the payment company takes", TOPMATE_BILL.charge],
];

function Bill({ name, sub, className = "", children, total, get, getClass }) {
  return (
    <article className={`rounded-xl border border-ink/10 px-6 py-7 text-ink sm:px-8 ${className}`}>
      <h3 className="font-heading text-lg font-bold">{name}</h3>
      <p className="mt-0.5 text-sm text-muted">{sub}</p>
      <dl className="mt-5 border-t border-dashed border-ink/20 pt-3">
        <Row label="You charge" value={PRICE} strong />
        {children}
        <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-dashed border-ink/20 pt-4">
          <dt className="text-base font-semibold">Total bill</dt>
          <dd className="whitespace-nowrap text-base font-semibold tabular-nums">{total}</dd>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-4">
          <dt className="text-base font-semibold">You get</dt>
          <dd className={`whitespace-nowrap font-display font-extrabold tabular-nums ${getClass}`}>{get}</dd>
        </div>
      </dl>
    </article>
  );
}

function Row({ label, note, value, strong }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${note ? "py-3" : "py-1"}`}>
      <dt className={`text-sm ${strong ? "font-semibold" : ""}`}>
        {label}
        {note && <span className="mt-0.5 block text-muted">{note}</span>}
      </dt>
      <dd className={`whitespace-nowrap text-sm tabular-nums ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

/**
 * Starter's bill for one ₹1,000 appointment, beside Topmate's for the same one. Theirs is
 * longer because it has more lines; that is the point, so it stands still. Ours comes first
 * on a phone. Lead pages only (see docs/marketing/product-facts.md); every number comes from
 * data/plans.js and data/allIn.js. `onBrand` is for a maroon ground.
 */
export default function WholeBill({ compare = true, onBrand = false, className = "" }) {
  return (
    <div className={className}>
      <div className={`mx-auto grid items-start gap-5 ${compare ? "max-w-4xl md:grid-cols-2 lg:gap-8" : "max-w-md"}`}>
        <Bill
          name="Meeticulous Starter"
          sub="One paid appointment"
          className="bg-white"
          total={`${PRICES.starterCut} (${inr(ALL_IN_EXAMPLE.price * STARTER_COMMISSION_PCT / 100)})`}
          get={PRICES.starterOn1000}
          getClass="text-5xl text-maroon"
        >
          {COVERED.map((label) => <Row key={label} label={label} value={<span className="font-medium text-maroon">Included</span>} />)}
        </Bill>
        {compare && (
          <Bill
            name="Topmate"
            sub="The same appointment, through your own link"
            className="bg-blush"
            total={`about ${TOPMATE_BILL.total}`}
            get={`about ${TOPMATE_BILL.hostGets}`}
            getClass="text-3xl text-ink"
          >
            {TOPMATE_LINES.map(([label, note, value]) => <Row key={label} label={label} note={note} value={value} />)}
          </Bill>
        )}
      </div>
      <p className={`mx-auto mt-5 text-center text-xs leading-relaxed ${compare ? "max-w-3xl" : "max-w-md"} ${onBrand ? "text-blush" : "text-muted"}`}>
        {ALL_IN_EXAMPLE_LINE} This assumes your PAN is on file. {ALL_IN_NO_PAN} Your client also pays a {PRICES.platformFee} {PLATFORM_FEE_LABEL} on appointments of {inr(PLATFORM_FEE_FLOOR_INR)} or more.
        {compare && (
          <>
            {" "}Topmate&rsquo;s {TOPMATE_BILL.pct}, GST and payment charge are from the FAQ on{" "}
            <a href={TOPMATE_FEES.source} target="_blank" rel="noopener noreferrer" className={`font-semibold underline underline-offset-2 ${onBrand ? "text-white" : "text-primary-cta"}`}>topmate.io</a>
            {" "}(checked {TOPMATE_FEES.checked}). It doesn&rsquo;t give an exact payment charge, so we used {PRICES.gateway}, the usual one with Razorpay. TDS is not counted on their side.
          </>
        )}
      </p>
    </div>
  );
}

/** The bill with its headline, for a Lead page. Indian tax and rupees, so it is not shown outside India. */
export function WholeBillSection({ title = ALL_IN_LINE, sub = `${ALL_IN_EXAMPLE_LINE} The payment charge, GST, TDS and TCS are already in it.`, className = "" }) {
  if (getPricingRegion() === "INTL") return null;
  return (
    <section aria-labelledby="whole-bill" className={`px-5 py-16 sm:px-8 lg:py-20 ${className}`}>
      <h2 id="whole-bill" className="text-balance text-center font-display text-4xl font-extrabold leading-tight text-maroon sm:text-5xl">{title}</h2>
      <p className="mx-auto mt-4 max-w-[620px] text-center text-lg leading-relaxed text-ink/70">{sub}</p>
      <WholeBill className="mt-10" />
    </section>
  );
}
