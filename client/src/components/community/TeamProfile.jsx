import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { getTeamBadges, getTeamMonth } from '../../services/communityApi';
import { HELP_CARD, QUESTIONS, TEAM } from '../../pages/community/teamProfiles';
import Seo from '../common/Seo';
import { ProfileTabIcon as Icon } from '../profile/ProfileIcons';
import Dialog from './Dialog';
import TipWidget from './TipWidget';
import './teamProfile.css';

// Public profile of a team member. It answers one thing first: who am I talking to, and can
// they help me? Team members only (founder, 2026-12-25); hosts keep their own page.
// Words and facts: pages/community/teamProfiles.js. Activity, counts and badges: the database.

const IST = 'Asia/Kolkata';
const fmt = (n) => n.toLocaleString('en-IN');
const many = (n, one, more) => `${fmt(n)} ${n === 1 ? one : more}`;
const thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: IST }).slice(0, 7);
const shift = (month, by) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const monthName = (month, opts = { month: 'long' }) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
const fullName = (p) => [p.name, p.lastName].filter(Boolean).join(' ');
const HIDDEN_BADGE_PAGE = 'team-member-of-meeticulous'; // staff can't be earned, so it has no public page

function Pill({ person }) {
  return (
    <span className={`tp-pill ${person.ai ? 'tp-pill--mod' : 'tp-pill--boss'}`}>
      {person.ai && <span className="tp-pill__ai">AI</span>}{person.title}
    </span>
  );
}

function Month({ data, name, day, onDay }) {
  const active = new Map(data.days.map((d) => [d.day, d]));
  const [y, m] = data.month.split('-').map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // weeks start on Monday
  const today = new Date().toLocaleDateString('en-CA', { timeZone: IST });
  return (
    <div className="tp-month" role="group" aria-label={`${name}, ${monthName(data.month, { month: 'long', year: 'numeric' })}`}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="tp-month__wd" aria-hidden="true">{d}</span>)}
      {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} aria-hidden="true" />)}
      {Array.from({ length }, (_, i) => i + 1).map((d) => {
        const on = active.get(d);
        const later = `${data.month}-${String(d).padStart(2, '0')}` >= today;
        return on
          ? <button key={d} type="button" className="tp-day" aria-pressed={d === day} onClick={() => onDay(d)} aria-label={`${d} ${monthName(data.month)}, ${tally(on)}`}>{d}</button>
          : <span key={d} className={later ? 'tp-day--later' : 'tp-day--off'}>{d}</span>;
      })}
    </div>
  );
}
const tally = (d) => [d.posts && many(d.posts, 'post', 'posts'), d.replies && many(d.replies, 'reply', 'replies')].filter(Boolean).join(', ');

function Activity({ person }) {
  const [month, setMonth] = useState(null); // null = the last month they were seen in
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(null);

  useEffect(() => {
    let live = true;
    setFailed(false);
    getTeamMonth(person.slug, month)
      .then((d) => { if (live) { setData(d); setDay(d.days.at(-1)?.day ?? null); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [person.slug, month]);

  const shown = month || data?.month;
  const loading = !failed && (!data || data.month !== shown);
  const picked = data?.days.find((d) => d.day === day);
  const more = picked ? picked.posts + picked.replies - picked.items.length : 0;

  return (
    <section className="tp-p tp-cal" aria-busy={loading}>
      <div>
        <div className="tp-cal__head">
          <h2 className="tp-h2">{shown ? `${person.name}’s ${monthName(shown)}` : `${person.name} in the community`}</h2>
          {shown && (
            <div className="tp-cal__nav">
              <button type="button" className="tp-round" aria-label="Previous month" disabled={shown <= person.since} onClick={() => setMonth(shift(shown, -1))}><Arrow left /></button>
              <button type="button" className="tp-round" aria-label="Next month" disabled={shown >= thisMonth()} onClick={() => setMonth(shift(shown, 1))}><Arrow /></button>
            </div>
          )}
        </div>
        {failed && <p className="tp-note">This month couldn&rsquo;t load just now. <Link to="/community">Open the community</Link></p>}
        {loading && <div className="tp-skel" aria-hidden="true" />}
        {!failed && !loading && <Month data={data} name={person.name} day={day} onDay={setDay} />}
      </div>
      {!failed && !loading && (
        <div className="tp-detail" aria-live="polite">
          {picked ? (
            <>
              <p className="tp-detail__n">{picked.day}</p>
              <p className="tp-meta">{monthName(data.month)}, {tally(picked)}</p>
              <ul>
                {picked.items.map((i) => <li key={i.text}><Link to={i.url}>{i.kind === 'reply' ? `“${i.text}”` : i.text}</Link></li>)}
              </ul>
              {more > 0 && <p className="tp-meta">and {fmt(more)} more</p>}
            </>
          ) : <p className="tp-meta">Nothing posted in {monthName(data.month)}{shown === thisMonth() ? ' yet' : ''}.</p>}
        </div>
      )}
    </section>
  );
}

function Arrow({ left = false }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

function Words({ person }) {
  const [i, setI] = useState(0);
  const [quote, about, to] = person.words[i];
  const step = (by) => setI((n) => (n + by + person.words.length) % person.words.length);
  return (
    <section className="tp-p tp-words">
      <h2 className="tp-h2">In {person.name}&rsquo;s words</h2>
      <div aria-live="polite"><blockquote>{quote}</blockquote></div>
      <div className="tp-words__nav">
        <button type="button" className="tp-round" aria-label="Previous quote" onClick={() => step(-1)}><Arrow left /></button>
        <button type="button" className="tp-round" aria-label="Next quote" onClick={() => step(1)}><Arrow /></button>
        <Link to={to}>{about}</Link>
      </div>
    </section>
  );
}

function WhoToAsk({ person, onMessage }) {
  const [pick, setPick] = useState(() => QUESTIONS.findIndex(([, who]) => who !== person.slug)); // open on someone else
  const [, who, why] = QUESTIONS[pick];
  const other = TEAM[who];
  const action = () => {
    if (!other) return <Link to={HELP_CARD.to} className="mt-btn mt-btn--block no-underline">Open Help chat</Link>;
    if (other.slug !== person.slug) return <Link to={`/community/${other.slug}`} className="mt-btn mt-btn--block no-underline">Meet {other.name}</Link>;
    return other.chat
      ? <Link to={other.chat} className="mt-btn mt-btn--block no-underline">Chat with {other.name}</Link>
      : <button type="button" className="mt-btn mt-btn--block" onClick={onMessage}>Message {other.name}</button>;
  };
  return (
    <section className="tp-p tp-ask" id="who-to-ask">
      <div>
        <h2 className="tp-h2 tp-h2--l">Who should you ask?</h2>
        <p className="tp-meta">Pick what is on your mind.</p>
        <div className="tp-qs">
          {QUESTIONS.map(([q], i) => <button key={q} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>{q}</button>)}
        </div>
      </div>
      <div className="tp-card" aria-live="polite">
        <div className={`tp-card__art tp-ground--${other ? other.slug : 'help'}`}>
          <img src={other ? other.portrait : HELP_CARD.image} alt="" loading="lazy" />
        </div>
        <div className="tp-card__in">
          <h3>{other ? fullName(other) : 'A person in Help'}</h3>
          {other && <Pill person={other} />}
          <p>{why}</p>
          {action()}
        </div>
      </div>
    </section>
  );
}

function MessageDialog({ person, onClose }) {
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const bare = 'focus:border-0 focus:shadow-none focus:outline-none focus:ring-0';
  const send = (e) => {
    e.preventDefault();
    window.location.href = `mailto:${person.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    onClose();
  };
  return (
    <Dialog title={`Message ${person.name}`} onClose={onClose}>
      <form onSubmit={send} className="flex flex-col gap-4">
        <div className="mt-field">
          <label className="mt-label" htmlFor="msg-subject">Subject</label>
          <div className="mt-input"><input id="msg-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="What's this about?" className={bare} /></div>
        </div>
        <div className="mt-field">
          <label className="mt-label" htmlFor="msg-body">Message</label>
          <div className="mt-input mt-input--textarea"><textarea id="msg-body" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Write to ${person.name}…`} className={`resize-none ${bare}`} /></div>
        </div>
        <p className="mb-0 text-sm text-muted">This opens your email app, addressed to {person.email}.</p>
        <div className="mt-dialog__actions">
          <button type="button" onClick={onClose} className="mt-btn mt-btn--ghost">Cancel</button>
          <button type="submit" disabled={!text.trim()} className="mt-btn">Send</button>
        </div>
      </form>
    </Dialog>
  );
}

const jump = (id) => document.getElementById(id)?.scrollIntoView({
  behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start',
});

export default function TeamProfile({ person }) {
  const { user } = useAuth();
  const [badges, setBadges] = useState([]);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    let live = true;
    getTeamBadges(person.slug).then((r) => { if (live) setBadges(r.badges || []); }).catch(() => {}); // no badges, no shelf
    return () => { live = false; };
  }, [person.slug]);

  const share = async () => {
    const url = window.location.href;
    try { await navigator.clipboard.writeText(url); toast.success('Profile link copied'); }
    catch { toast('Copy this link: ' + url); }
  };

  const [askTitle, askList] = person.ask;
  const [elseTitle, elseList] = person.elsewhere;

  return (
    <div className={`tp tp--${person.slug}`}>
      <Seo title={person.pageTitle} robots="noindex,follow" />
      <div className="tp-grid">
        <div className="tp-a">
          <header className="tp-port">
            <div className={`tp-port__art tp-ground--${person.slug}`}><img src={person.portrait} alt={fullName(person)} width="720" height="720" /></div>
            <div className="tp-port__name">
              <img className="tp-port__mascot" src={person.mascot} alt="" />
              <h1>{person.name}{person.lastName && <>{' '}<small>{person.lastName}</small></>}</h1>
              <Pill person={person} />
            </div>
          </header>
          <section className="tp-p tp-facts">
            <h2 className="tp-h2">Good to know</h2>
            {person.avatar && <div className="tp-me"><img src={person.avatar[0]} alt="" width="56" height="56" /><p><span className="tp-meta">In the community</span>{person.avatar[1]}</p></div>}
            <dl>{person.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </section>
        </div>

        <div className="tp-b">
          <section className="tp-p tp-say">
            <h2>{person.heading}</h2>
            <p>{person.lead}</p>
            <div className="tp-can">
              <div className="tp-can__yes"><h3>{askTitle}</h3><ul>{askList.map((x) => <li key={x}>{x}</li>)}</ul></div>
              <div className="tp-can__no"><h3>{elseTitle}</h3><ul>{elseList.map((x) => <li key={x}>{x}</li>)}</ul></div>
            </div>
            <div className="tp-acts">
              {person.chat
                ? <Link to={person.chat} className="mt-btn no-underline">Chat with {person.name}</Link>
                : <button type="button" className="mt-btn" onClick={() => setWriting(true)}>Message {person.name}</button>}
              <button type="button" className="mt-btn mt-btn--ghost" onClick={() => jump('support')}>{person.tip.heading}</button>
              <button type="button" className="mt-btn mt-btn--ghost" onClick={share}><Icon name="share" size={18} />Share</button>
            </div>
          </section>
          <Activity person={person} />
        </div>

        <Words person={person} />

        <WhoToAsk person={person} onMessage={() => setWriting(true)} />
        <aside className="tp-tip" id="support">
          <TipWidget {...person.tip} displayName={person.name} contactEmail="team@meeticulous.com" editableRecipient={!!user?.is_admin} />
        </aside>

        {badges.length > 0 && (
          <section className="tp-p tp-badges">
            <h2 className="tp-h2">Badges earned</h2>
            <ul>
              {badges.map((b) => {
                const inner = (
                  <>
                    <img src={b.image_url} alt="" loading="lazy" />{b.name}
                    {b.earned_at && <span>{new Date(b.earned_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST })}</span>}
                  </>
                );
                return <li key={b.id}>{b.slug === HIDDEN_BADGE_PAGE ? inner : <Link to={`/badges/${b.slug}`}>{inner}</Link>}</li>;
              })}
            </ul>
          </section>
        )}
        <nav className={`tp-p tp-links ${badges.length ? '' : 'tp-links--wide'}`} aria-label={`More about ${person.name}`}>
          <h2 className="tp-h2">More</h2>
          <ul>{person.links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}</ul>
        </nav>
      </div>
      {writing && <MessageDialog person={person} onClose={() => setWriting(false)} />}
    </div>
  );
}
