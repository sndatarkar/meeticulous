// Section 6: how to switch, in three steps. Each step has its own small drawn scene on a
// white card; the cards share one height and one baseline.
import { Copy, Globe, MessageCircle, UserRound } from 'lucide-react';
import { S } from './facts';

function SignInArt() {
  return (
    <div className="smx-step__stage smx-signin">
      <div className="smx-signin__go"><span>Continue with Google</span></div>
      <div className="smx-signin__go"><span>Continue with LinkedIn</span></div>
      <div className="smx-signin__password"><span>Password</span><b>Not needed</b></div>
    </div>
  );
}

// Same sample services as the intro's booking page. Hours are [start, end] on a 9 am to 6 pm day.
const SERVICES = [['CV review', '30 min', '₹500'], ['Coaching session', '45 min', '₹800']];
const WEEK = [['Mon', 10, 17], ['Tue', 10, 17], ['Wed', 12, 18], ['Thu', 10, 17], ['Fri', 10, 14], ['Sat'], ['Sun']];

const hour = (h) => (h > 12 ? h - 12 : h);

function HoursArt() {
  return (
    <div className="smx-step__stage smx-hours">
      {SERVICES.map(([name, mins, price]) => <p key={name}><b>{name}</b><span>{mins}</span><b>{price}</b></p>)}
      <div className="smx-hours__week">
        {WEEK.map(([day, from, to]) => (
          <div key={day}>
            <div>{from ? <i style={{ top: `${((from - 9) / 9) * 100}%`, bottom: `${((18 - to) / 9) * 100}%` }}><b>{hour(from)}</b><b>{hour(to)}</b></i> : <em>Off</em>}</div>
            <span>{day}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PLACES = [[UserRound, 'Instagram bio'], [MessageCircle, 'WhatsApp'], [Globe, 'Website']];

function ShareArt() {
  return (
    <div className="smx-step__stage smx-share">
      <div className="smx-share__link"><span>meeticulous.com/career-coaching</span><b><Copy />Copy</b></div>
      <svg viewBox="0 0 300 50" preserveAspectRatio="none"><path d="M150 0V50M50 50V37Q50 25 62 25H238Q250 25 250 37V50" /></svg>
      <ul>{PLACES.map(([Icon, label]) => <li key={label}><i><Icon /></i><span>{label}</span></li>)}</ul>
    </div>
  );
}

const STEPS = [
  {
    Art: SignInArt,
    alt: 'Two buttons, Continue with Google and Continue with LinkedIn, above a password field marked Not needed',
    title: 'Sign in with Google or LinkedIn',
    body: 'Your host account uses your Google or LinkedIn sign-in. No password to make up.',
  },
  {
    Art: HoursArt,
    alt: 'Two sample services with their length and price in rupees, above a week with open hours set from Monday to Friday and the weekend off',
    title: 'Add your services and availability',
    body: 'Recreate your Setmore services (paid ones from ₹100) and set your weekly hours.',
  },
  {
    Art: ShareArt,
    alt: 'A sample booking link with a Copy button, leading to an Instagram bio, WhatsApp and a website',
    title: 'Share your link',
    body: 'Put it in your Instagram bio, WhatsApp or website. Clients pick a slot and pay by UPI or card.',
  },
];

export default function SwitchSteps() {
  return (
    <section aria-labelledby="switch-title" className="bg-sand px-5 py-16 sm:px-8 sm:py-20 lg:py-32">
      <div className="mx-auto max-w-[1160px]">
        <h2 id="switch-title" className="mb-0 text-balance font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em] text-primary md:text-center lg:text-[56px]">
          How do I switch from {S.name}? <span className="md:block">Three steps.</span>
        </h2>
        <ol className="mt-12 grid gap-14 md:mt-16 md:gap-10 lg:mt-20 lg:grid-cols-3 lg:gap-8">
          {STEPS.map(({ Art, alt, title, body }, i) => (
            <li key={title} className="grid gap-6 md:grid-cols-[1fr_48%] md:items-center md:gap-10 lg:flex lg:flex-col lg:items-stretch lg:gap-8">
              <div className="flex flex-1 items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white font-display text-xl font-extrabold text-primary">{i + 1}</span>
                <div className="pt-1.5">
                  <h3 className="mb-0 text-balance font-display text-xl font-extrabold leading-tight tracking-[-0.02em] text-primary">{title}</h3>
                  <p className="mt-2 text-pretty text-base leading-relaxed text-ink">{body}</p>
                </div>
              </div>
              <div role="img" aria-label={alt} className="smx-step"><div aria-hidden="true"><Art /></div></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
