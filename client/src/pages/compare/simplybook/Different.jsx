// "What's different" on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 4).
//
// Layout follows simplybook.me's "Everything you need": centred heading, an accordion on the
// left and one tall tinted picture panel on the right that changes with the open item. Under
// 1024px the panel is gone and each picture sits inside its own item.

import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Gauge, IndianRupee, ReceiptIndianRupee, Wallet } from 'lucide-react';
import { STRIPE_INDIA } from '../../../data/competitors';
import { PRICES, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_INR } from '../../../data/plans';
import DifferentArt, { EXAMPLE } from './DifferentArt';
import { FREE, MONTHLY, PREM, YEARLY, commission, inr } from './facts';
import { SECTION, TITLE } from './shared';
import '../simplybookComparison.css';

const DIFFERENT = [
  {
    id: 'upi', icon: IndianRupee, title: 'UPI at checkout, no gateway of your own',
    body: `Clients pay by UPI or card through Razorpay when they book, on both plans. Meeticulous collects the payment and settles it to your Indian bank account after a one-time KYC. ${STRIPE_INDIA}`,
    link: { to: '/features/payments', label: 'How payments work' },
  },
  {
    id: 'pricing', icon: ReceiptIndianRupee, title: 'Rupee pricing, GST included',
    body: `${PREM} is ${MONTHLY} a month or ${YEARLY} a year, GST included.`,
    link: { to: '/pricing', label: 'See both plans' },
  },
  {
    id: 'cap', icon: Gauge, title: 'No booking cap on either plan',
    body: `Unlimited paid services and bookings on ${FREE} and ${PREM}. ${FREE} is free with ${commission.free} commission per paid booking, payment charge and tax included; ${PREM} takes ${commission.premium} on appointments.`,
  },
  {
    id: 'fees', icon: Wallet, title: 'Every fee, written down',
    body: `Clients pay a flat ${inr(PLATFORM_FEE_INR)} Platform Fee (GST included, appointments of ${inr(PLATFORM_FEE_FLOOR_INR)}+) on top of your price. On ${FREE}, our ${commission.free} covers the payment charge, GST, TDS and TCS: you get ${EXAMPLE.starter} of ${EXAMPLE.price}. On ${PREM}, you pay only the payment charge of ${PRICES.gatewayFull} and TDS of ${EXAMPLE.tds} (plus ${EXAMPLE.tcs} TCS if GST-registered): you get ${EXAMPLE.payout}.`,
    link: { to: '/host-fees', label: 'Read the host fees' },
  },
];

function Item({ id, icon: Icon, title, body, link, open, onOpen }) {
  return (
    <li className="py-2 first:pt-0 last:pb-0">
      <h3 className="m-0">
        <button
          type="button"
          id={`different-${id}`}
          aria-expanded={open}
          aria-controls={`different-${id}-body`}
          onClick={(e) => onOpen(id, e.currentTarget)}
          className="sbx-acc__button group flex items-center gap-4 py-3 text-left"
        >
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-md ${open ? 'bg-maroon text-white' : 'bg-white text-maroon'}`}>
            <Icon size={24} aria-hidden="true" />
          </span>
          <span className="flex-1 text-balance text-lg font-semibold leading-snug text-ink group-hover:text-maroon sm:text-xl sm:leading-snug">{title}</span>
          <ChevronDown size={24} aria-hidden="true" className="sbx-acc__chevron shrink-0 text-maroon" />
        </button>
      </h3>
      {/* Closed text stays in the page for search. `inert` keeps it out of the tab order and
          away from screen readers, and the stylesheet folds it. */}
      <div id={`different-${id}-body`} inert={open ? undefined : ''} className="sbx-acc__body">
        <div className="sbx-acc__clip">
          <div className="pb-4 pt-1 sm:pl-16">
            <p className="m-0 text-pretty text-base leading-relaxed text-muted">{body}</p>
            {link && (
              <Link to={link.to} className="sbx-link mt-1 inline-flex min-h-[44px] items-center gap-2 font-semibold text-maroon hover:text-maroon-dark hover:no-underline">
                {link.label} <ArrowRight size={20} aria-hidden="true" />
              </Link>
            )}
          </div>
          <div aria-hidden="true" className="sbx-art mb-4 mt-1 lg:hidden"><DifferentArt id={id} /></div>
        </div>
      </div>
    </li>
  );
}

export default function Different() {
  const [openId, setOpenId] = useState(DIFFERENT[0].id);
  const pressed = useRef(null);

  const onOpen = (id, button) => {
    pressed.current = { button, top: button.getBoundingClientRect().top };
    setOpenId(id);
  };

  // On a phone the item that closes can be taller than the screen. Without this, the title
  // just pressed would jump up out of sight; it stays under the finger instead. From 1024px the
  // pictures have their own panel and the items are short, so the page is left alone.
  useLayoutEffect(() => {
    if (!pressed.current || !window.matchMedia?.('(max-width: 1023px)')?.matches) return;
    const { button, top } = pressed.current;
    const moved = button.getBoundingClientRect().top - top;
    if (moved) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [openId]);

  return (
    <section aria-labelledby="different-title" className={`bg-cream ${SECTION}`}>
      <h2 id="different-title" className={TITLE}>What&rsquo;s different for hosts <span className="text-rose">in India?</span></h2>
      <div className="mx-auto mt-10 grid max-w-[1160px] gap-16 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <ul role="list" className="sbx-acc m-0 list-none divide-y divide-[color:var(--border-1)] p-0">
          {DIFFERENT.map((d) => <Item key={d.id} {...d} open={d.id === openId} onOpen={onOpen} />)}
        </ul>
        <div aria-hidden="true" className="sbx-art hidden lg:grid">
          <DifferentArt key={openId} id={openId} />
        </div>
      </div>
    </section>
  );
}
