// The member pass card — one component for every surface (guest wallet, public
// tier page, host previews, admin). Three families from designs/member-pass-cards:
//   groovy  Groovy Pop    art blobs + a solid dock panel the text sits on
//   mascot  Mascot Squad  one official plush mascot per colourway
//   stamp   Stamp Club    poster left + stamp strip right (team initials in Braille)
// Colours come only from pass tokens (data-pass="<family>-<colourway>");
// the ee badge is the official ee file. No chips, no contactless, no blur.
// `view` comes from utils/memberPass.js → passView().
import { useLayoutEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import PassArt from './PassArt';
import { brailleCells, STAMP_ICONS, STAMP_INITIALS } from '../../utils/braille';
import '../../styles/memberPass.css';

const MASCOTS = { ankur: 'Ankur', pal: 'Pal', rupy: 'Rupy', tara: 'Tara' };

// Size the tier name to its length, like the design (long names step down).
const tierSize = (name, max, k) => `calc(${Math.min(max, k / Math.max(5, String(name || '').length)).toFixed(2)} * var(--cq))`;

function Status({ status }) {
  // A not-yet-member's pass carries no status pill: "Preview" adds nothing on a
  // page that is already selling the tier.
  if (status.tone === 'preview') return null;
  return (
    <span className={`mpass-pill mpass-pill--${status.tone}`}>
      {['active', 'cancelling'].includes(status.tone) && <span className="mpass-dot" aria-hidden="true" />}
      {status.label}
    </span>
  );
}

function HostRow({ view, showPrice = true, hostHref = null }) {
  // Checkout: just the photo and "by <host>", linking to the host's memberships.
  if (hostHref) {
    return (
      <div className="mpass-hostrow">
        <Link to={hostHref} className="mpass-host mpass-host--link">
          <span className="mpass-av" aria-hidden="true">
            {view.avatarUrl ? <img src={view.avatarUrl} alt="" width={28} height={28} /> : view.initials}
          </span>
          <span className="mpass-hostname">by {view.hostName}</span>
        </Link>
      </div>
    );
  }
  return (
    <div className="mpass-hostrow">
      <div className="mpass-host">
        <span className="mpass-av" aria-hidden="true">
          {view.avatarUrl ? <img src={view.avatarUrl} alt="" width={28} height={28} /> : view.initials}
        </span>
        <span className="mpass-hostmeta">
          <span className="mpass-hostname">{view.hostName}</span>
          <span className="mpass-fact">{view.fact}</span>
        </span>
      </div>
      {showPrice && <span className="mpass-price">{view.price}</span>}
    </div>
  );
}

// Every benefit, as a checklist on the pass (tier page): replaces the one-line summary.
function Perks({ perks }) {
  return (
    <ul className="mpass-perks">
      {perks.map((p) => (
        <li key={p}><Check aria-hidden="true" strokeWidth={2.6} /><span>{p}</span></li>
      ))}
    </ul>
  );
}

function Foot({ view, onDetails, withSummary = true, buy = null }) {
  return (
    <div className="mpass-foot">
      <span className="mpass-meta">
        {withSummary && <span className="mpass-perk">{view.summary}</span>}
        <span className="mpass-exp">{view.numberLine ? `${view.numberLine} · ` : ''}{view.expiry}</span>
      </span>
      {buy ? <div className="mpass-buy">{buy}</div> : onDetails && (
        <button type="button" className="mpass-details" onClick={onDetails} aria-label={`${view.tierName} pass details`}>
          Details
        </button>
      )}
    </div>
  );
}

// `fill` lets the pass take its parent's height instead of the card ratio.
// `showPrice={false}` when the price sits right beside the pass (tier page plan card).
// `showPerks` lists every benefit on the pass (tier page) instead of the summary line.
// `byHost`: the host goes into the title ("Friends by Shubham") and the host row
// (avatar, name, joined line) is dropped — tier page, where space is for benefits.
// `topRight` replaces the ee when `back` is set; `foot` replaces the whole foot (checkout).
// `buy`: the purchase block (billing switch, price, Join) set into the pass's foot —
// the tier page hero, where the pass carries everything about the membership.
export default function MemberPass({ view, onDetails, fill = false, showPrice = true, showPerks = false, byHost = false, buy = null, back = null, topRight = null, foot = null, hostHref = null, className = '' }) {
  // One line, one size: "Friends by Shubham Datarkar".
  const title = byHost ? `${view.tierName} by ${view.hostName}` : view.tierName;
  const hostRow = byHost && !showPrice ? null : <HostRow view={view} showPrice={showPrice} hostHref={hostHref} />;
  const perks = showPerks && view.perks?.length ? <Perks perks={view.perks} /> : null;
  const ref = useRef(null);
  const titleRef = useRef(null);
  // byHost title ("Inner Circle by Shubham Datarkar") is one line that always
  // spans the full text width of the pass: measure it and scale the font to fit.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!byHost || !el || typeof ResizeObserver === 'undefined') return undefined;
    const fit = () => {
      el.style.fontSize = '';
      const box = el.parentElement;
      const cs = box ? getComputedStyle(box) : null;
      const avail = box ? box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : 0;
      const text = el.scrollWidth;
      if (!(avail > 0 && text > 0)) return;
      const cur = parseFloat(getComputedStyle(el).fontSize) || 16;
      el.style.fontSize = `${Math.max(12, (cur * avail) / text * 0.98)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(ref.current);
    document.fonts?.ready?.then(fit);
    return () => ro.disconnect();
  }, [byHost, title]);
  const [family, colourway] = view.styleKey.split('-');


  const ee = <span className="mpass-ee" role="img" aria-label="Meeticulous" />;
  const top = (
    <div className="mpass-top">
      {/* `back` (checkout): a back pill takes the left; the ee moves right. */}
      {back ? <>{back}{topRight || ee}</> : <>{ee}<Status status={view.status} /></>}
    </div>
  );

  let body;
  if (family === 'groovy') {
    body = (
      <div className="mpass-hud">
        {top}
        <p className={`mpass-tier ${byHost ? 'mpass-tier--fit' : ''}`} style={{ '--tsize': tierSize(title, 10.6, 110) }}><span ref={titleRef}>{title}</span></p>
        {perks && <div className="mpass-perks-wrap">{perks}</div>}
        <div className="mpass-dock">
          {hostRow}
          {foot || <Foot view={view} onDetails={onDetails} withSummary={!perks} buy={buy} />}
        </div>
      </div>
    );
  } else if (family === 'mascot') {
    body = (
      <>
        <img className="mpass-mascot" src={`/about/mascot-${colourway}.png`} alt="" loading="lazy" decoding="async" />
        <div className="mpass-hud">
          {top}
          <p className={`mpass-tier ${byHost ? 'mpass-tier--fit' : ''}`} style={{ '--tsize': tierSize(title, 9.4, 92) }}><span ref={titleRef}>{title}</span></p>
          {perks}
          {hostRow}
          {foot || <Foot view={view} onDetails={onDetails} withSummary={!perks} buy={buy} />}
        </div>
      </>
    );
  } else {
    const [Fill, Alt] = STAMP_ICONS[colourway] || STAMP_ICONS.emerald;
    body = (
      <>
        <div className="mpass-left">
          {top}
          <p className={`mpass-tier ${byHost ? 'mpass-tier--fit' : ''}`} style={{ '--tsize': tierSize(title, 9.4, 90) }}><span ref={titleRef}>{title}</span></p>
          {perks}
          {hostRow}
          {foot || <Foot view={view} onDetails={onDetails} withSummary={!perks} buy={buy} />}
        </div>
        {/* Purely decorative: no numbers, labels or counters. */}
        <div className="mpass-strip" aria-hidden="true">
          {/* The team's initials in Braille: raised dot = filled stamp, flat = alt stamp. */}
          {brailleCells(STAMP_INITIALS[colourway] || '').map((cell, c) => (
            <div key={c} className="mpass-stamps">
              {cell.flat().map((on, i) => {
                const Icon = on ? Fill : Alt;
                return <span key={i} className={`mpass-stamp ${on ? '' : 'is-alt'}`}><Icon fill="currentColor" strokeWidth={0} /></span>;
              })}
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className={`mpass-stage ${fill ? 'mpass-stage--fill' : ''} ${className}`}>
      <article
        ref={ref}
        data-pass={view.styleKey}
        className={`mpass mpass--${family} mpass--${view.status.tone} ${fill ? 'mpass--fill' : ''} ${buy ? 'mpass--hero' : ''}`}
        aria-label={`${view.tierName} member pass, ${view.hostName}${family === 'mascot' ? `, with ${MASCOTS[colourway]}` : ''}`}
      >
        <PassArt family={family} colourway={colourway} />
        {body}
      </article>
    </div>
  );
}
