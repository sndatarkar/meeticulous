import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Sparkles } from 'lucide-react';
import firstNameOf from '../../utils/firstName';

// Author data is exactly what serializeAuthor sends: {display_name, avatar_url, role, badge, profile_url}.
// Hosts link to their public page (profile_url); guests and deleted accounts never link.
const BADGES = {
  official: { label: 'Meeticulous', cls: 'mt-badge--official', Icon: BadgeCheck },
  staff: { label: 'Staff', cls: 'mt-badge--official', Icon: BadgeCheck },
  ai: { label: 'AI', cls: 'mt-badge--ai', Icon: Sparkles },
};
const ROLES = { host: { label: 'Host', cls: 'mt-badge--brand' }, guest: { label: 'Guest', cls: '' } };

const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '–';

function tone(author) {
  if (!author || author.role === 'deleted') return 'mt-avatar--neutral';
  if (author.badge === 'ai') return 'mt-avatar--ink';
  if (author.badge) return 'mt-avatar--brand';
  return author.role === 'host' ? '' : 'mt-avatar--neutral';
}

export function Avatar({ author, size = 'm' }) {
  const px = size === 's' ? 32 : 40;
  return (
    <span className={`mt-avatar ${size === 's' ? 'mt-avatar--s' : ''} ${tone(author)}`} aria-hidden="true">
      {author?.avatar_url
        ? <img src={author.avatar_url} alt="" width={px} height={px} loading="lazy" />
        : author?.role === 'deleted' ? '–' : initials(author?.display_name)}
    </span>
  );
}

export function AuthorBadge({ author }) {
  const b = BADGES[author?.badge];
  if (b) {
    return <span className={`mt-badge mt-badge--s ${b.cls}`}><b.Icon size={16} aria-hidden="true" />{b.label}</span>;
  }
  const r = ROLES[author?.role];
  return r ? <span className={`mt-badge mt-badge--s ${r.cls}`}>{r.label}</span> : null;
}

// The one identity row: avatar · name · seal · handle · time, on a single line that
// truncates instead of wrapping. Every surface (feed card, detail, thread, reply) uses
// THIS — when each one built its own header, the same author rendered on one, two or
// three lines depending on width, which is what made the spacing look arbitrary.
//
// `badge` is the caller's <IdentityBadge/> node rather than an import, so this file and
// IdentityBadge (which needs Avatar from here) don't form an import cycle. The seal
// already encodes the role by colour, so the text role pill stays out of this row.
//
// `action` (the card's "⋯" menu) is only used by the collaboration header, where it sits on
// line 1 so the headline and co-author lines keep the full card width on a phone.
export default function AuthorChip({ author, meta, size = 'm', avatar = true, badge = null, collaborators = [], action = null }) {
  const name = author?.display_name || 'Deleted account';
  const handle = author?.profile_url ? `@${author.profile_url.replace(/^\//, '')}` : null;
  const authorName = author?.profile_url
    ? <Link to={author.profile_url} className="mt-identity__name">{name}</Link>
    : <span className="mt-identity__name">{name}</span>;

  // A collaboration post: a row of avatars (author in front and fully visible, the first
  // co-author beside, "+N" for everyone else; never more than two photos), then author
  // (+ seal), the author's headline when there is one, and "with" co-author(s) · time.
  // No @handle — next to a co-author's name it read as theirs.
  if (collaborators.length) {
    const more = collaborators.length - 1;
    // Several co-authors go by first name so they fit on one line of a phone.
    const coName = (c) => (more ? firstNameOf(c.display_name) : c.display_name);
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {avatar && (
          <span className="mt-avatar-row" aria-hidden="true">
            <Avatar author={author} />
            <Avatar author={collaborators[0]} size="s" />
            {more > 0 && <span className="mt-avatar mt-avatar--s">+{more}</span>}
          </span>
        )}
        <div className="mt-identity-stack">
          <div className="mt-identity">
            {authorName}
            {badge && <span className="mt-identity__seal">{badge}</span>}
            {action && <span className="mt-identity__action">{action}</span>}
          </div>
          {author?.headline && <p className="mt-identity__headline" title={author.headline}>{author.headline}</p>}
          <p className="mt-identity__line2">
            <span className="mt-identity__with">with</span>
            {collaborators.map((c, i) => (
              <Fragment key={c.id}>
                {i > 0 && <span className="mt-identity__with">{i === collaborators.length - 1 ? 'and' : ','}</span>}
                {c.profile_url
                  ? <Link to={c.profile_url} className="mt-identity__coname" title={c.display_name}>{coName(c)}</Link>
                  : <span className="mt-identity__coname" title={c.display_name}>{coName(c)}</span>}
              </Fragment>
            ))}
            {meta && <span className="mt-identity__time">{meta}</span>}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {avatar && <Avatar author={author} size={size} />}
      <div className="mt-identity">
        {authorName}
        {badge && <span className="mt-identity__seal">{badge}</span>}
        {handle && <span className="mt-identity__handle">{handle}</span>}
        {meta && <span className="mt-identity__time">{meta}</span>}
      </div>
    </div>
  );
}
