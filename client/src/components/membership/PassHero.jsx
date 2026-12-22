// Tier page hero (/:u/membership/:tier): the membership's whole story in one
// card, in the tier's pass colourway. Text sits on the flat card ground (left);
// the family's art fills a panel on the right, with the purchase block (billing
// switch, price, Join) set into it on a solid chip. Colours: pass tokens only.
import { useState } from 'react';
import PassArt from './PassArt';
import { brailleCells, STAMP_ICONS, STAMP_INITIALS } from '../../utils/braille';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';

import '../../styles/passHero.css';

// `buyTop`: sits on the price card's first row, right of the ee (the billing switch).
export default function PassHero({ view, description, badges = [], buy, buyTop = null, headingId, crumb = null }) {
  const [family, colourway] = view.styleKey.split('-');
  const [failedAvatar, setFailedAvatar] = useState(null);
  const [Fill, Alt] = STAMP_ICONS[colourway] || STAMP_ICONS.emerald;

  return (
    <section data-pass={view.styleKey} className={`ph ph--${family}`} aria-labelledby={headingId}>
      <div className="ph-main">
        {crumb && <div className="ph-crumb">{crumb}</div>}
        {badges.length > 0 && (
          <div className="ph-top">{badges.map((b) => <span key={b} className="ph-badge">{b}</span>)}</div>
        )}

        <h1 id={headingId} className="ph-title">{view.tierName}</h1>
        {/* Host name (with avatar) goes to the host's main profile page. */}
        {(() => {
          const inner = (
            <>
              <span className="ph-av" aria-hidden="true">
                {view.avatarUrl && view.avatarUrl !== failedAvatar
                  ? <img src={view.avatarUrl} onError={() => setFailedAvatar(view.avatarUrl)} alt="" width={28} height={28} />
                  : view.initials}
              </span>
              by {view.hostName}
            </>
          );
          return view.hostUsername
            ? <p className="ph-by"><Link to={`/${view.hostUsername}`} className="ph-by-link">{inner}</Link></p>
            : <p className="ph-by">{inner}</p>;
        })()}
        {description && <p className="ph-desc">{description}</p>}

        {view.perks.length > 0 && (
          <ul className="ph-perks" aria-label="What you get">
            {view.perks.map((p) => (
              <li key={p}><Check aria-hidden="true" strokeWidth={2.6} /><span>{p}</span></li>
            ))}
          </ul>
        )}
        {view.numberLine && <p className="ph-number">{view.numberLine}</p>}
      </div>

      {/* Brand mark sits in the hero's top-right corner. */}
      <span className="ph-ee ph-ee--corner" role="img" aria-label="Meeticulous" />
      <div className="ph-side">
        <div className="ph-art" aria-hidden="true">
          {family === 'stamp' ? (
            <div className="ph-braille" title={STAMP_INITIALS[colourway]}>
              {brailleCells(STAMP_INITIALS[colourway] || '').map((cell, i) => (
                <span key={i} className="ph-braille-cell">
                  {cell.flat().map((on, j) => {
                    // raised dot = the filled stamp, flat dot = the other stamp
                    const Icon = on ? Fill : Alt;
                    return <span key={j} className={`ph-stamp ${on ? '' : 'is-alt'}`}><Icon fill="currentColor" strokeWidth={0} /></span>;
                  })}
                </span>
              ))}
            </div>
          ) : (
            <PassArt family={family} colourway={colourway} hero />
          )}
        </div>
        <div className="ph-stage" aria-hidden="true">
          {family === 'mascot' && (
            <span className="ph-mascot-wrap">
              <img className="ph-mascot" src={`/about/mascot-${colourway}.png`} alt="" decoding="async" />
            </span>
          )}
        </div>
        <div className="ph-buy">
          <div className="ph-buy-top">
            {buyTop || (view.status.tone !== 'preview' && (
              <span className="ph-pill">
                {['active', 'cancelling'].includes(view.status.tone) && <span className="ph-dot" aria-hidden="true" />}
                {view.status.label}
              </span>
            ))}
          </div>
          {buy}
        </div>
      </div>
    </section>
  );
}
