import { ICON_X } from '../blog/shareIcons';
import { shareText } from '../../data/changelog';

// Two share buttons for a changelog release: the Meeticulous community feed
// (opens a new post with the text filled in) and X (tweet intent). Both open a
// new window; the text always fits X's 280-character limit with the link.
const SITE_URL = 'https://meeticulous.com';

const ShareRelease = ({ r }) => {
  const url = `${SITE_URL}/changelog/${r.version}`;
  const text = shareText(r);
  const links = [
    {
      key: 'meeticulous',
      label: 'Share on Meeticulous',
      href: `/community/new?text=${encodeURIComponent(`${text}\n\n${url}`)}`,
      icon: <img src="/brand/ds/02-ee/mt-ee-maroon.svg" alt="" width="20" height="20" />,
    },
    {
      key: 'x',
      label: 'Share on X',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      icon: <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={ICON_X} fill="currentColor" /></svg>,
    },
  ];
  return (
    <div className="flex gap-2">
      {links.map((l) => (
        <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} title={l.label}
          className={`cl-share cl-share--${l.key}`}>
          {l.icon}
        </a>
      ))}
    </div>
  );
};

export default ShareRelease;
