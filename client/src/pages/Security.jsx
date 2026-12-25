// /security — "is my money and data safe?" in plain words.
//
// HONESTY: every line restates /privacy, /refund, /host-fees or a help article, or is
// checked in the server: signature check (paymentController), payout holds
// (services/routeAutoPayoutService), KYC encryption (kycController), the 15-minute
// phone rule (lib/contactVisibility), the Starter client limit (planService).
// Never add a certificate, an audit, an uptime figure or the word "guaranteed".
import { CreditCard, EyeOff, Database, ShieldCheck, Clock, Landmark } from 'lucide-react';
import InfoPage, { InfoSection, TextLink } from '../components/common/InfoPage';
import { DATA_SHARING_LINE, FREE_PLAN, PREMIUM_PLAN, STARTER_CRM_CLIENTS } from '../data/plans';

const MONEY = [
  { Icon: CreditCard, title: 'Your client pays Razorpay', body: 'Card, UPI and netbanking details go straight to Razorpay, a PCI-DSS compliant payment gateway. They never reach us.' },
  { Icon: ShieldCheck, title: 'We check the payment', body: 'A paid booking is confirmed only after our server has verified Razorpay’s signature on the payment.' },
  { Icon: Clock, title: 'The payout is held', body: 'For an appointment, until about 24 hours after the session ends. For products, courses and memberships, 7 days after the sale.' },
  { Icon: Landmark, title: 'It goes to your bank', body: 'Payouts are sent through Razorpay Route once your KYC is approved and your payout account is active. There is nothing to request.' },
];

const NEVER = ['Card numbers and CVVs', 'UPI PINs', 'Netbanking passwords'];
const KEEP = [
  'Your profile, services and prices',
  'Each booking: name, email, phone, time and any notes',
  'The payment ID, amount and status',
  'For hosts: PAN, bank account number and, if you add it, Aadhaar. These are encrypted.',
];

const SHARED = [
  ['Razorpay', 'Takes payments and sends host payouts'],
  ['Supabase', 'Stores our database, sign-ins and images'],
  ['Google', 'Calendar events and Meet links, for hosts who connect it'],
  ['Email providers and AiSensy', 'Send confirmations and reminders by email and WhatsApp'],
  ['Anthropic and Voyage AI', 'Run the Tithi assistant and AI writing help, using the text you type there'],
  ['Sentry', 'Tells us when something breaks'],
  ['PostHog, Google Analytics and Microsoft Clarity', 'Show us how the site is used, if you accept analytics'],
  ['Meta and Google Ads', 'Measure our own adverts. They may receive a scrambled (hashed) email or phone number'],
];

export const FAQS = [
  { q: 'Is it safe to pay on Meeticulous?', a: 'Payments run through Razorpay, and your card or UPI details go to Razorpay, not to us. If something goes wrong with a payment, email team@meeticulous.com with your booking ID.' },
  { q: 'Do you store my card?', a: 'No. We keep the payment ID, the amount and the status, so we can confirm the booking and trace a refund.' },
  { q: 'Who can see my phone number when I book?', a: `The host you booked. On ${FREE_PLAN.name}, the host sees it from 15 minutes before the session. On ${PREMIUM_PLAN.name}, it also stays in their client list.` },
  { q: 'Do you sell my data?', a: `${DATA_SHARING_LINE} We also share it with authorities when the law requires it. Our Privacy Policy has the full list.` },
  { q: 'Is my data kept in India?', a: 'Not all of it. Some of the services we use store or process data outside India, as our privacy policy explains.' },
  { q: 'What happens if there is a data breach?', a: 'We tell each affected person without delay and notify the Data Protection Board of India, as our privacy policy sets out. No online service can promise perfect security, and we don’t.' },
];

export default function Security() {
  return (
    <InfoPage
      path="/security" crumb="Security" og="security" illo="payment"
      title="Is Meeticulous Safe? Payments, Data and Privacy"
      description="How Meeticulous handles your money and data: who takes the payment, when you are paid, what we store, who we share it with, and how to leave with your clients."
      heading="Your money and your clients’ details," accent="explained plainly."
      lead="You trust us with payments, a PAN and your client list. This page says what happens to each, in the same words we use in our policies."
      faqs={FAQS}
      cta={{ to: '/become-a-host', label: 'Create your booking page', more: <TextLink to="/privacy">Read the privacy policy</TextLink> }}
    >
      <InfoSection id="money" title="How a payment reaches you" tint>
        <ol className="grid gap-5 sm:grid-cols-2">
          {MONEY.map(({ Icon, title, body }, i) => (
            <li key={title} className="mt-card">
              <Icon size={24} className="text-maroon" aria-hidden="true" />
              <h3 className="mt-card__title">{i + 1}. {title}</h3>
              <p className="mt-card__body">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-2xl leading-relaxed">
          Every deduction is listed in the <TextLink to="/host-fees">host fee schedule</TextLink>. If plans change, see{' '}
          <TextLink to="/features/cancellations-and-refunds">cancellations and refunds</TextLink>.
        </p>
      </InfoSection>

      <InfoSection id="data" title="What we keep, and what we never see">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="mt-card">
            <EyeOff size={24} className="text-maroon" aria-hidden="true" />
            <h3 className="mt-card__title">Never reaches us</h3>
            <ul className="list-disc space-y-2 pl-5">{NEVER.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="mt-card">
            <Database size={24} className="text-maroon" aria-hidden="true" />
            <h3 className="mt-card__title">We keep</h3>
            <ul className="list-disc space-y-2 pl-5">{KEEP.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
      </InfoSection>

      <InfoSection id="shared" title="Who we share it with" lead="We don’t sell personal data. These services help us run Meeticulous, and each gets only what its job needs." tint>
        <dl className="divide-y divide-ink/10 rounded-xl bg-white px-6">
          {SHARED.map(([who, why]) => (
            <div key={who} className="grid gap-1 py-4 sm:grid-cols-[1fr_1.4fr] sm:gap-6">
              <dt className="font-semibold">{who}</dt>
              <dd className="text-ink/80">{why}</dd>
            </div>
          ))}
        </dl>
      </InfoSection>

      <InfoSection id="leaving" title="You can leave, and take your clients with you">
        <div className="max-w-3xl space-y-4 text-base leading-relaxed sm:text-lg">
          <p>
            <strong>Your client list.</strong> Download it as a spreadsheet whenever you like. {PREMIUM_PLAN.name} covers every client.{' '}
            {FREE_PLAN.name} covers your {STARTER_CRM_CLIENTS} most recent, with the last 4 digits of each phone number.
          </p>
          <p>
            <strong>Your Google Calendar.</strong> You can remove our access from your Google Account at any time.
          </p>
          <p>
            <strong>Your account.</strong> Email team@meeticulous.com from your registered address and we delete it. We keep invoices and
            payment records, because the law requires them. <TextLink to="/help/docs/deleting-your-account">What gets deleted</TextLink>
          </p>
        </div>
      </InfoSection>

      <InfoSection id="report" title="Who we are, and how to report a problem" tint>
        <p className="max-w-3xl text-base leading-relaxed sm:text-lg">
          Meeticulous is run by Rajmudra Media LLP, from Nagpur. If you see a charge you don’t recognise, or think you’ve found a security
          problem, email <a href="mailto:team@meeticulous.com" className="font-semibold text-maroon underline underline-offset-2">team@meeticulous.com</a>{' '}
          and tell us what you saw. Our Grievance Officer’s details are in the <TextLink to="/privacy">privacy policy</TextLink>.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
