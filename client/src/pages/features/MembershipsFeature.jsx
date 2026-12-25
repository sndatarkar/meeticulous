// /features/memberships — bespoke feature page (2026-12-22).
//
// Section order matches the other feature pages: hero + live demo · fact chips ·
// without vs with · how it works · members-only posts demo · billing facts ·
// plan maths · testimonials · FAQ · closing CTA. Tokens only (BRAND_RULES).
// The hero renders the REAL member pass (components/membership/MemberPass) from
// a sample tier, so the page can never show a pass the product cannot make.
//
// HONESTY: every claim checked in code on 2026-12-22.
//   tiers .................... membershipController: 3 per program, at most 2 paid + 1 free (same on Starter and Pro)
//   tier fields .............. name, monthly price, optional yearly (1x < yearly < 12x monthly), perks (<=12), description, seat cap, pass colourway
//   billing .................. Razorpay Subscriptions, monthly or yearly; "Renews by UPI AutoPay or card" (MembershipCheckout.jsx)
//   sign-in .................. guests confirm a code inside checkout
//   upgrades ................. prorated difference now; downgrades, cycle switches = at period end (services/membershipPlanChange.js)
//   failed payment ........... past_due, access kept 3 days past period end (entitlement.js)
//   cancel ................... at cycle end, access until period end
//   members-only posts ....... post visibility public | free members | a tier; higher tiers unlock lower; teaser or first 140 chars + lock
//   member pass .............. 3 families, 12 colourways, member number kept for good, pass ID, seat number on capped tiers
//   seat cap ................. soft: "N of M left" when 20% or fewer remain; a paying member is never refused
//   commission ............... plans.js goods rate, all-in; no Platform Fee for members
//   KYC for paid tiers ....... PAN, plus GSTIN if registered; free tiers need none
//   flags .................... community_memberships + membership_purchase ON live (2026-12-22)
// NOT claimed: members-only community spaces (general spaces are not gated),
// discounts on services, listing on /explore, pre-renewal reminders.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, CalendarClock, Check, CreditCard, Crown, Eye, Gift, IndianRupee,
  Lock, MessageCircle, RefreshCw, Repeat, Ticket, Users, X,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import MemberPass from '../../components/membership/MemberPass';
import { passView } from '../../utils/memberPass';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from '../../data/plans';
import { FaqSection, FinalCta, PlanKeep, PrimaryCta, QuoteGrid, glass, inr } from './goodsFeatureKit';

const HOST = { name: 'Riya Mehta', username: null };
const TIERS = [
  { name: 'Circle', type: 'free', price_inr: 0, perks: ['Members-only posts', 'Monthly Q&A thread'], pass_colourway: 'pal', position: 0 },
  { name: 'Insider', type: 'paid', price_inr: 299, price_inr_yearly: 2999, perks: ['Everything in Circle', 'Weekly deep-dive posts', 'Templates each month'], pass_colourway: 'rupy', position: 1 },
  { name: 'Inner circle', type: 'paid', price_inr: 799, price_inr_yearly: 7999, perks: ['Everything in Insider', 'Monthly group call recording', 'First access to new courses'], pass_colourway: 'tara', position: 2, max_members: 50 },
];

const CHIPS = [
  { icon: Crown, label: 'Up to 3 tiers, one of them free' },
  { icon: CalendarClock, label: 'Monthly or yearly billing' },
  { icon: Repeat, label: 'Renews by UPI AutoPay or card' },
  { icon: Lock, label: 'Members-only posts' },
  { icon: Ticket, label: 'A numbered member pass' },
  { icon: IndianRupee, label: 'No Platform Fee for members' },
];

const STEPS = [
  { title: 'Set up your tiers', desc: 'Up to three: at most two paid and one free. Give each a name, a monthly price, an optional yearly price and up to 12 perks.' },
  { title: 'Publish your membership', desc: 'Name the programme, add a cover and go live once a tier is ready. Your membership page lists the tiers side by side.' },
  { title: 'Members join and pay', desc: 'They confirm a code to sign in, then start a Razorpay subscription that renews by UPI AutoPay or card. Free tiers join instantly.' },
  { title: 'Post for your members', desc: 'Choose who can read each community post: everyone, free members or a paid tier. Others see a teaser and a lock.' },
];

const BILLING = [
  { icon: CalendarClock, title: 'Monthly or yearly', body: 'Every paid tier has a monthly price. Add a yearly price below twelve months to reward members who commit.' },
  { icon: RefreshCw, title: 'Upgrades are prorated', body: 'A member moving up a tier pays only the difference for the rest of the cycle. Moving down waits until the period they have paid for ends.' },
  { icon: CreditCard, title: 'A failed payment is not an instant lockout', body: 'If a renewal fails, the membership shows Payment due and access carries on for three days past the period end.' },
  { icon: X, title: 'Cancelling is fair to both sides', body: 'A member who cancels keeps access until the period they paid for ends, and their pass shows the date.' },
];

const FAQ = [
  { q: 'How many tiers can I offer?', a: `Up to three per membership: at most two paid tiers and one free tier. The limit is the same on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}.` },
  { q: 'Can members pay yearly?', a: 'Yes, if you add a yearly price to a paid tier. It has to be less than twelve times the monthly price, and members pick monthly or yearly at checkout.' },
  { q: 'How do members pay?', a: 'Through a Razorpay subscription that renews by UPI AutoPay or card. They sign in with a code first; free tiers skip the payment step.' },
  { q: 'What does a member get?', a: 'The perks you list, the community posts you mark for their tier (higher tiers also see posts for lower tiers), and a member pass with a member number that stays theirs.' },
  { q: 'Can I cap a tier?', a: 'Yes. Set a seat cap and the tier page shows how many seats are left once only a few remain. Someone who has already paid is never turned away.' },
  { q: 'What happens if a payment fails?', a: 'The membership shows Payment due and the member keeps access for three days past the end of the period.' },
  { q: 'How much commission do you take?', a: `${STARTER_GOODS_COMMISSION_PCT}% on ${FREE_PLAN.name} and ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, everything included. The gateway fee and TDS/TCS are included in the commission, and members pay exactly your tier price with no Platform Fee.` },
  { q: 'Do I need KYC?', a: 'For paid tiers, yes: approved KYC with your PAN, plus your GSTIN if you are GST registered. Free tiers work without it.' },
  { q: 'When do I get paid?', a: 'Each payment is held for 7 days after the member pays, then sent to your bank automatically. Your KYC needs to be approved and your payout account active first.' },
  { q: 'Can a member get a refund?', a: 'No, memberships are not refundable. A member can cancel at any time and keeps access until the period they paid for ends. A charge made by mistake, such as a double charge or one after a cancellation took effect, is returned, as set out in our refund policy.' },
];

/* Hero demo: pick a tier and a billing period; the real member pass updates. */
function PassDemo() {
  const [k, setK] = useState(1);
  const [billing, setBilling] = useState('monthly');
  const tier = TIERS[k];
  const view = passView({
    tier,
    program: { pass_family: 'mascot' },
    host: HOST,
    membership: { status: 'active', started_at: '2026-11-04T00:00:00+05:30', billing_cadence: billing === 'yearly' ? 'annual' : 'monthly', member_no: '0042', seat_no: tier.max_members ? 7 : null },
  });
  const price = tier.type === 'free' ? 'Free' : billing === 'yearly' ? `${inr(tier.price_inr_yearly)} / year` : `${inr(tier.price_inr)} / month`;
  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className={`rounded-xl p-4 ${glass}`}>
        <div role="group" aria-label="Sample tiers" className="grid grid-cols-3 gap-2">
          {TIERS.map((t, i) => (
            <button key={t.name} type="button" aria-pressed={k === i} onClick={() => setK(i)}
              className={`rounded-md border px-2.5 py-2 text-left transition-colors ${k === i ? 'border-pink-300 bg-pink-300/15' : 'border-white/10'}`}>
              <span className="block text-[12px] font-semibold text-white">{t.name}</span>
              <span className="block font-display text-[13px] font-bold text-pink-300">{t.type === 'free' ? 'Free' : `${inr(t.price_inr)}/mo`}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div role="group" aria-label="Billing" className="flex gap-1 rounded-full border border-white/10 p-1">
            {['monthly', 'yearly'].map((b) => (
              <button key={b} type="button" aria-pressed={billing === b} disabled={tier.type === 'free'} onClick={() => setBilling(b)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-60 ${billing === b ? 'bg-pink-300 text-maroon-900' : 'text-white/80'}`}>
                {b === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
          <span className="font-display text-sm font-bold text-white" aria-live="polite">{price}</span>
        </div>
        <div className="mt-4"><MemberPass view={view} /></div>
      </div>
      <p className="mt-3 text-center text-[11px] text-white/70">A sample pass from the Mascot Squad family</p>
    </div>
  );
}

/* Members-only posts: the same post, seen by a visitor and by a member. */
function LockedPost() {
  const [member, setMember] = useState(false);
  return (
    <div className="mx-auto mt-12 max-w-xl">
      <div role="group" aria-label="View the post as" className="mx-auto flex w-fit gap-1 rounded-full border border-maroon-100 bg-white p-1">
        {[[false, 'A visitor'], [true, 'An Insider member']].map(([v, label]) => (
          <button key={label} type="button" aria-pressed={member === v} onClick={() => setMember(v)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${member === v ? 'bg-maroon text-white' : 'text-ink/75'}`}>
            {label}
          </button>
        ))}
      </div>
      <article className="mt-8 rounded-xl border border-maroon-100 bg-white p-6" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-semibold text-faint">Riya Mehta · Insider</span>
          {!member && <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2.5 py-1 text-[11px] font-semibold text-maroon"><Lock size={12} aria-hidden /> Insider</span>}
        </div>
        <h3 className="mt-2 font-display text-lg font-bold text-ink">How I price a three-month retainer</h3>
        {member ? (
          <p className="mt-3 text-[15px] leading-relaxed text-ink/80">
            Start from the hours you protect each week, not the deliverables. I price the first month at full rate, then hold the next two at the same number so the client feels the commitment. The template I use is attached below.
          </p>
        ) : (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-ink/80">The retainer maths I use with every new client, plus my template.</p>
            <p className="mt-4 text-sm font-semibold text-maroon">Join Insider to read the full post.</p>
          </>
        )}
      </article>
      <p className="mt-4 text-center text-sm text-ink/75">Visitors see your teaser line, or the first 140 characters, and a lock. Higher tiers read everything for the tiers below them.</p>
    </div>
  );
}

export default function MembershipsFeature() {
  const canonical = `${SITE_URL}/features/memberships`;
  const seo = {
    title: 'Paid Memberships for Creators in India | Meeticulous',
    description: 'Run free and paid membership tiers from your booking page. Monthly or yearly billing by UPI AutoPay or card, members-only posts and a member pass.',
  };
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'Memberships',
    serviceType: 'Paid membership subscriptions for creators and professionals',
    image: ogCard('features-memberships'),
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  return (
    <div className="feature-page-dark overflow-x-clip bg-maroon-800 text-white">
      <Seo title={seo.title} description={seo.description} canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1" siteName="Meeticulous" locale="en_IN"
        ogTitle="Turn your regulars into members." ogDescription={seo.description}
        image={ogCard('features-memberships')} jsonLd={jsonLd} />

      {/* 1 · HERO + member pass demo */}
      <section className="bg-maroon-dark px-5 pb-16 pt-8 sm:px-8 lg:flex lg:min-h-[calc(100svh-57px)] lg:flex-col lg:justify-center lg:pb-24">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-white/75">
              <Link to="/" className="text-white/75 hover:text-white hover:no-underline">Home</Link>
              <span aria-hidden className="mx-2">/</span><Link to="/features" className="text-inherit hover:no-underline hover:opacity-80">Features</Link>
              <span aria-hidden className="mx-2">/</span><span aria-current="page" className="text-white">Memberships</span>
            </nav>
            <Reveal as="h1" instant className="mt-4 font-display text-[clamp(2.1rem,3.7vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white">
              Paid memberships <span className="text-pink-300">for the people who keep coming back.</span>
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mt-4 max-w-xl text-base leading-relaxed text-white/80 lg:text-[17px]">
              Offer free and paid tiers from your booking page. Members renew monthly or yearly by UPI AutoPay or card, read your members-only posts and carry a numbered pass.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <PrimaryCta onBrand>Start free <ArrowRight size={16} aria-hidden /></PrimaryCta>
              <a href="#plans" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:no-underline">See what each plan keeps <ArrowRight size={15} aria-hidden /></a>
            </Reveal>
          </div>
          <Reveal instant delay={0.12}><PassDemo /></Reveal>
        </div>
      </section>

      {/* 2 · FACT CHIPS */}
      <section className="border-y border-white/10 bg-maroon-800 px-5 py-8 sm:px-8">
        <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-2.5">
          {CHIPS.map((c) => (
            <li key={c.label} className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white/90 ${glass}`}>
              <c.icon size={14} className="text-pink-300" aria-hidden /> {c.label}
            </li>
          ))}
        </ul>
      </section>

      {/* 3 · WITHOUT vs WITH */}
      <section className="bg-cream px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-ink">
            A WhatsApp group and monthly reminders <span className="text-maroon">is not a membership.</span>
          </Reveal>
          <Reveal as="p" delay={0.05} className="mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
            Collecting a fee every month by hand turns your best supporters into a chore. Here is the same membership, both ways.
          </Reveal>
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <Reveal className="rounded-xl border border-maroon-100 bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-faint"><MessageCircle size={14} aria-hidden /> A group + payment reminders</div>
              <div className="mt-5 space-y-2.5 rounded-xl bg-cream p-4 text-[13px]" aria-hidden>
                <p className="w-fit max-w-[85%] rounded-md border border-maroon-100 bg-white px-3 py-2 text-ink/75">Reminder: this month’s ₹299 is due</p>
                <p className="ml-auto w-fit max-w-[80%] rounded-md bg-blush px-3 py-2 text-ink">Paid, sent the screenshot</p>
                <p className="ml-auto w-fit max-w-[80%] rounded-md bg-blush px-3 py-2 text-ink">Can I add my friend to the group?</p>
              </div>
              <ul className="mt-6 space-y-3">
                {['You chase every renewal and check every screenshot', 'Anyone in the group sees everything, paid or not', 'No record of who joined when, or at what price'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] text-ink/75"><X size={16} className="mt-0.5 shrink-0" aria-hidden /><span><span className="sr-only">Without: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.06} className="rounded-xl border-2 border-maroon bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-maroon"><BadgeCheck size={14} aria-hidden /> Tiers with automatic renewals</div>
              <div className="mt-5 grid grid-cols-3 gap-2" aria-hidden>
                {TIERS.map((t) => (
                  <div key={t.name} className="rounded-md border border-maroon-100 p-3">
                    <div className="text-[12px] font-semibold">{t.name}</div>
                    <div className="font-display text-sm font-bold text-maroon">{t.type === 'free' ? 'Free' : `${inr(t.price_inr)}/mo`}</div>
                  </div>
                ))}
              </div>
              <ul className="mt-6 space-y-3">
                {['Renewals run on their own by UPI AutoPay or card', 'Each post shows in full only to the tiers you choose', 'You see your members, their tier and your monthly recurring revenue'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] font-medium text-ink"><Check size={16} className="mt-0.5 shrink-0 text-maroon" aria-hidden /><span><span className="sr-only">With Meeticulous: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 4 · HOW IT WORKS */}
      <section className="bg-maroon-800 px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-white">
            Set it up once. <span className="text-pink-300">Renewals run themselves.</span>
          </Reveal>
          <ol className="mt-16 grid gap-10 md:grid-cols-4 md:gap-6">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.06} className="flex gap-5 md:block">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pink-300 font-display text-lg font-extrabold text-maroon-900">{i + 1}</span>
                <div className="md:mt-6">
                  <h3 className="font-display text-lg font-bold text-white">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/80">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* 5 · MEMBERS-ONLY POSTS */}
      <section className="bg-blush px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <Reveal as="h2" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
            One post, <span className="text-maroon">two views.</span>
          </Reveal>
          <Reveal as="p" delay={0.05} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
            Write in your community as usual and choose who reads it in full: everyone, free members or a paid tier.
          </Reveal>
        </div>
        <LockedPost />
      </section>

      {/* 6 · BILLING + PASS */}
      <section className="bg-maroon-dark px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">
            Billing that is <span className="text-pink-300">fair to members and to you.</span>
          </Reveal>
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            {BILLING.map((c, i) => (
              <Reveal key={c.title} delay={(i % 2) * 0.05} className={`rounded-xl p-7 ${glass}`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-pink-300/20 text-pink-300"><c.icon size={19} aria-hidden /></span>
                <h3 className="mt-4 font-display text-lg font-bold leading-tight text-white">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{c.body}</p>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[[Ticket, 'A pass with a number', 'Each member gets a pass in your chosen design, with a member number that stays theirs and the date they joined.'],
              [Users, 'Seat caps for small groups', 'Cap a tier and its page shows how many seats are left once only a few remain.'],
              [Gift, 'A free tier to start', 'Let people join for free, read your free-member posts and upgrade when they are ready.']].map(([Icon, t, b]) => (
              <div key={t} className="flex items-start gap-3.5 rounded-xl border border-white/10 p-6">
                <Icon size={18} className="mt-0.5 shrink-0 text-pink-300" aria-hidden />
                <div><h3 className="font-display text-base font-bold text-white">{t}</h3><p className="mt-1 text-sm leading-relaxed text-white/80">{b}</p></div>
              </div>
            ))}
          </div>
          <p className="mt-8 flex items-center gap-2 text-sm text-white/80"><Eye size={15} className="text-pink-300" aria-hidden /> Your membership page lists every tier, its perks and its price, so people can compare before they join.</p>
        </div>
      </section>

      {/* 7 · PLAN MATHS */}
      <section id="plans" className="scroll-mt-20 bg-cream px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <Reveal as="h2" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Memberships on both plans. <span className="text-maroon">Keep more on {PREMIUM_PLAN.name}.</span>
            </Reveal>
            <Reveal as="p" delay={0.05} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
              Pick how many paying members you have on a ₹299 tier and see what each plan keeps in a month.
            </Reveal>
          </div>
          <PlanKeep unitPrice={299} unitLabel="members" countLabel="Paying members" start={25} max={500} />
        </div>
      </section>

      <QuoteGrid names={['Happy Singh', 'Vishal Chaware', 'Tushar Malvi']}
        heading={<>From hosts already <span className="text-pink-300">booked through Meeticulous.</span></>} />

      <PageByline />
      <PageGuides />

      <FaqSection heading={<>Membership questions, <span className="text-pink-300">answered.</span></>} items={FAQ} />

      <FinalCta
        title="Your regulars, as members."
        body="Start free, set up a free tier and a paid one, and go live when you are ready."
        related={[['/features/courses', 'Courses'], ['/features/digital-products', 'Digital products'], ['/community', 'Community'], ['/help/docs/running-paid-memberships', 'Running paid memberships (help)']]}
      />
    </div>
  );
}
