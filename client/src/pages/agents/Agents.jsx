import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useHideChrome } from '../../context/ChromeContext';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, organizationJsonLd } from '../../utils/seo';
import { startTerritory } from './territory';
import './agents.css';

// /agents — the four Meeticulous agents (Pal, Rupy, Ankur, Tara) start in the centre on every
// visit and claim the page tile by tile, forever. React renders the shell; territory.js drives
// the sprites and the canvas outside React's render loop.
export default function Agents() {
  useHideChrome();
  const fieldRef = useRef(null);
  const canvasRef = useRef(null);
  const barRef = useRef(null);
  const legendRef = useRef(null);

  useEffect(() => startTerritory({
    field: fieldRef.current,
    canvas: canvasRef.current,
    bar: barRef.current,
    legend: legendRef.current,
  }), []);

  return (
    <div className="agents-page" ref={fieldRef}>
      <Seo
        title="Meet the Meeticulous Agents — Pal, Rupy, Ankur & Tara"
        description="Pal books, Rupy collects payments, Ankur follows up on WhatsApp and Tara reads your numbers. Watch the four Meeticulous agents claim the page."
        canonical={`${SITE_URL}/agents`}
        image={ogCard('agents')}
        jsonLd={[
          organizationJsonLd(),
          { ...collectionPageJsonLd({
            name: 'Meet the Meeticulous Agents',
            description: 'Pal books, Rupy collects payments, Ankur follows up on WhatsApp and Tara reads your numbers.',
            url: '/agents',
          }), '@type': 'WebPage' },
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Agents', path: '/agents' }] }),
        ]}
      />
      <canvas ref={canvasRef} aria-hidden="true" />
      <aside className="agents-hud" aria-label="Territory score">
        <h1>Meeticulous agents</h1>
        <p>Four agents, one page. Nobody gets to finish it. Hover or tap an agent.</p>
        <div className="agents-bar" ref={barRef} />
        <div className="agents-legend" ref={legendRef} />
        {/* In the HTML whether open or not, so a reader, a screen reader or a search engine
            can find out who these four are. */}
        <details className="agents-about">
          <summary>Who are they?</summary>
          <p>Pal, Rupy, Ankur and Tara are the four Meeticulous mascots. Each one looks after a part of running a business by appointment.</p>
          <h2>Pal, bookings</h2>
          <p>Pal keeps the calendar. Clients see your open times, pick one and <Link to="/features/online-scheduling">book online</Link>. Once a slot is booked, nobody else can take it.</p>
          <h2>Rupy, payments</h2>
          <p>Rupy looks after money. Clients <Link to="/features/payments">pay by UPI or card</Link> when they book, before the session, so there is no bill to chase afterwards.</p>
          <h2>Ankur, growth</h2>
          <p>Ankur helps clients come back, with <Link to="/features/notifications">reminders on WhatsApp and email</Link> before each session, so fewer people forget.</p>
          <h2>Tara, insights</h2>
          <p>Tara reads the numbers: <Link to="/features/analytics">earnings, bookings and repeat clients</Link>, so you can see which service earns the most.</p>
          <p>On this page they walk the grid and claim tiles in their own colour. When the page is full, they take tiles from each other, so nobody wins for long. Tap an agent to see how much of the page it holds right now.</p>
          <p><Link to="/about">About Meeticulous</Link></p>
        </details>
      </aside>
    </div>
  );
}
