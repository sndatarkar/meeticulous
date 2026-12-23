import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import CommunityIcon from './CommunityIcons';
import useClickFx from './useClickFx';

// Share plays its launch on the press and then opens the sheet / copies the link. The
// share sheet is the slowest thing on the card, so the effect must not wait for it.
async function share(item) {
  const url = `${window.location.origin}${item.url}`;
  try {
    if (navigator.share) await navigator.share({ url, title: item.title || 'Meeticulous Community' });
    else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    }
  } catch { /* share sheet dismissed */ }
}

export default function ShareButton({ item }) {
  const { trigger, fx } = useClickFx('share');
  // Sharing has no lasting state; the solid icon shows just long enough to confirm the press.
  const [shared, setShared] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const press = () => {
    trigger();
    setShared(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShared(false), 800);
    share(item);
  };
  return (
    <button
      type="button"
      onClick={press}
      aria-label="Share"
      title="Share"
      data-active={shared}
      className="mt-bare-action"
    >
      <CommunityIcon name="share" active={shared} size={21} fx={fx} />
    </button>
  );
}
