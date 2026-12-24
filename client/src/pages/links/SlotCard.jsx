import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { getAvailableSlots, getBookedSlots, getServiceBySlug } from '../../services/api';
import { prerendered } from '../../services/prerenderData';
import { buildCells, clock, twoDays } from './slotDays';

// Live times for one service, today and tomorrow. Reserve opens the normal booking page with the time
// already picked (?slot=), which re-checks it and handles the OTP: no second booking flow here.
export default function SlotCard({ username, slug, onStatus }) {
  const [service, setService] = useState(() => prerendered(`/host/${username}/${slug}`)?.service || null);
  const [days, setDays] = useState(twoDays);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [dayIdx, setDayIdx] = useState(0);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getServiceBySlug(username, slug);
        if (!alive) return;
        setService(data.service);
        const loaded = await Promise.all(twoDays().map(async (day) => {
          const [open, booked] = await Promise.all([
            getAvailableSlots(data.host.id, data.service.id, day.dateStr),
            // Booked times are only drawn as crossed out; without them the open times still work.
            getBookedSlots(data.host.id, day.dateStr).catch(() => ({ data: [] })),
          ]);
          return { ...day, ...buildCells({ open: open.data.slots, booked: booked.data, dateStr: day.dateStr }) };
        }));
        if (!alive) return;
        const first = loaded.findIndex((d) => d.openCount);
        setDays(loaded);
        setDayIdx(Math.max(0, first));
        setPicked(loaded[first]?.cells.find((c) => c.open) || null);
        setState('ready');
        if (first >= 0) onStatus?.(`Open for demos ${loaded[first].label.toLowerCase()}`);
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => { alive = false; };
  }, [username, slug, onStatus]);

  const day = days[dayIdx];
  const bookingUrl = `/${username}/booking/${slug}`;
  const chooseDay = (i) => {
    setDayIdx(i);
    setPicked(days[i].cells?.find((c) => c.open) || null);
  };

  return (
    <section className="lib-card lib-slots" aria-labelledby="lib-slots-title">
      <div className="lib-slots__head">
        <div>
          <h2 id="lib-slots-title" className="lib-title">{service?.duration ? `Book a ${service.duration}-min demo` : 'Book a demo'}</h2>
          <p className="lib-meta">Online · See how Meeticulous fits your work</p>
        </div>
        {service && <span className="lib-price">{Number(service.price) > 0 ? `₹${Number(service.price).toLocaleString('en-IN')}` : 'Free'}</span>}
      </div>

      <div className="lib-days" role="group" aria-label="Choose a day">
        {days.map((d, i) => (
          <button key={d.label} type="button" className="lib-day" aria-pressed={i === dayIdx} onClick={() => chooseDay(i)}>
            {d.label} <span className="lib-day__sub">{d.sub}</span>
          </button>
        ))}
      </div>

      {state === 'loading' && (
        <div className="lib-grid" role="status" aria-label="Loading times">
          {Array.from({ length: 6 }, (_, i) => <span key={i} className="lib-slot lib-slot--wait" />)}
        </div>
      )}
      {state === 'error' && <p className="lib-slots__note" role="status">Times didn’t load. You can still pick one on the booking page.</p>}
      {state === 'ready' && (day.openCount ? (
        <div className="lib-grid" role="group" aria-label={`Times on ${day.label.toLowerCase()}`}>
          {day.cells.map((c) => (
            <button
              key={c.time}
              type="button"
              className="lib-slot"
              disabled={!c.open}
              aria-pressed={c.open ? picked?.iso === c.iso : undefined}
              aria-label={c.open ? undefined : `${clock(c.time)}, booked`}
              onClick={() => setPicked(c)}
            >
              {c.open && picked?.iso === c.iso && <Check size={14} strokeWidth={3} aria-hidden="true" />}
              {clock(c.time)}
            </button>
          ))}
        </div>
      ) : <p className="lib-slots__note" role="status">No open times {day.label.toLowerCase()}.</p>)}

      <div className="lib-slots__foot">
        {day.openCount > 0
          ? <span className="lib-live"><span className="lib-dot" aria-hidden="true" />{day.openCount} open · IST</span>
          : <span />}
        <Link className="mt-btn mt-btn--s" to={picked ? `${bookingUrl}?slot=${encodeURIComponent(picked.iso)}` : bookingUrl}>
          {picked ? `Reserve ${day.label} · ${clock(picked.time)}` : 'See all times'}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {picked && day.openCount > day.cells.filter((c) => c.open).length && (
        <Link className="lib-more" to={bookingUrl}>See all times</Link>
      )}
    </section>
  );
}
