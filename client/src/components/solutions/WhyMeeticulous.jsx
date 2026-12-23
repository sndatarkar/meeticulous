import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, CalendarCheck, LockKeyhole, Heart } from 'lucide-react';
import './whyMeeticulous.css';

const FEATURES = [
  { title: 'Your own page', eyebrow: 'One link, all yours', body: 'List your services with their time and price on a page that carries your name. Put the link in your bio, on WhatsApp or on your website.', tags: ['Your photo and colours', 'Clear prices', 'One link'], mascot: 'rupy', icon: ShieldCheck, badge: 'Your page', next: 'Flexible scheduling' },
  { title: 'Flexible scheduling', eyebrow: 'Your time, your terms', body: 'Set the hours you want to work. Clients pick a free slot and book it themselves, and your Google Calendar stays in step.', tags: ['Live availability', 'Google Calendar', 'Automatic reminders'], mascot: 'tara', icon: CalendarCheck, badge: 'Your time', next: 'Secure payments' },
  { title: 'Secure payments', eyebrow: 'Paid before the session', body: 'Clients pay by UPI or card when they book. Your payout is released about 24 hours after the session, once your KYC is done.', tags: ['UPI & cards', 'Paid upfront', 'Payout to your bank'], mascot: 'pal', icon: LockKeyhole, badge: 'Get paid', next: 'More than sessions' },
  { title: 'More than sessions', eyebrow: 'Everything you sell', body: 'Sell digital products, courses and memberships from the same page as your appointments. Start free, and move to Pro when you grow.', tags: ['Products', 'Courses', 'Memberships'], mascot: 'ankur', icon: Heart, badge: 'Keep growing', next: 'Your own page' },
];

export default function WhyMeeticulous() {
  const [active, setActive] = useState(0);
  const interaction = useRef({ hovered: false, focused: false, startX: null, swiped: false });
  const advance = (direction) => setActive((value) => (value + direction + FEATURES.length) % FEATURES.length);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden || interaction.current.hovered || interaction.current.focused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setActive((value) => (value + 1) % FEATURES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="solutions-why px-5 py-16 sm:px-8 lg:py-24" aria-labelledby="solutions-why-heading">
      <div className="solutions-why__layout">
        <div className="solutions-why__intro">
          <p className="solutions-why__eyebrow">Why Meeticulous</p>
          <h2 id="solutions-why-heading">More than a<br /> booking — it’s a<br /> better way to<br /> grow.</h2>
          <div className="solutions-why__controls">
            <div className="solutions-why__arrows">
              <button type="button" aria-label="Previous feature" onClick={() => advance(-1)}><ChevronLeft size={17} /></button>
              <button type="button" aria-label="Next feature" onClick={() => advance(1)}><ChevronRight size={17} /></button>
            </div>
            <div className="solutions-why__auto"><strong>Next feature</strong><span>Auto-play</span></div>
          </div>
        </div>

        <div
          className="solutions-why__deck"
          role="region"
          aria-label="Why Meeticulous features"
          onMouseEnter={() => { interaction.current.hovered = true; }}
          onMouseLeave={() => { interaction.current.hovered = false; }}
          onFocusCapture={() => { interaction.current.focused = true; }}
          onBlurCapture={(event) => { interaction.current.focused = event.currentTarget.contains(event.relatedTarget); }}
          onPointerDown={(event) => {
            interaction.current.startX = event.clientX;
            interaction.current.swiped = false;
          }}
          onPointerMove={(event) => {
            const start = interaction.current.startX;
            if (start !== null && Math.abs(event.clientX - start) > 8) event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerUp={(event) => {
            const start = interaction.current.startX;
            interaction.current.startX = null;
            if (start !== null && Math.abs(event.clientX - start) > 45) {
              interaction.current.swiped = true;
              advance(event.clientX < start ? 1 : -1);
            }
          }}
          onPointerCancel={() => { interaction.current.startX = null; }}
          onClickCapture={(event) => {
            if (interaction.current.swiped) {
              event.preventDefault();
              event.stopPropagation();
              interaction.current.swiped = false;
            }
          }}
        >
          {FEATURES.map((feature, index) => {
            const depth = (index - active + FEATURES.length) % FEATURES.length;
            const Icon = feature.icon;
            return (
              <article key={feature.title} className={`solutions-why__card ${depth === 0 ? 'is-front' : ''}`} style={{ '--depth': depth, zIndex: FEATURES.length - depth }} onClick={(event) => {
                if (event.target.closest('button')) return;
                if (depth === 0) advance(1);
                else setActive(index);
              }}>
                <button type="button" className="solutions-why__card-tab" aria-label={`Show ${feature.title}`} onClick={() => setActive(index)}>
                  {depth === 0 ? feature.eyebrow : feature.title}
                </button>
                <div className="solutions-why__card-content" hidden={depth !== 0}>
                  <div className="solutions-why__copy">
                    <h3>{feature.title}</h3>
                    <p>{feature.body}</p>
                    <ul>{feature.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
                  </div>
                  <div className="solutions-why__illustration" aria-hidden="true">
                    <img src={`/about/mascot-${feature.mascot}.png`} alt="" width="256" height="256" draggable="false" />
                    <span className="solutions-why__badge"><Icon size={16} />{feature.badge}</span>
                  </div>
                  <button type="button" className="solutions-why__next" onClick={() => advance(1)}>Next up: {feature.next} <ArrowRight size={12} /></button>
                </div>
                {depth > 0 && <img className="solutions-why__peek" src={`/about/mascot-${feature.mascot}.png`} alt="" width="64" height="64" draggable="false" />}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
