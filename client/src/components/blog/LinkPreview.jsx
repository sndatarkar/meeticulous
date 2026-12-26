// Mouse click on a link in the article → a small preview (address, Open, Copy) instead
// of leaving the page. Keyboard, touch, and ctrl/middle clicks follow the link as usual.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { SITE_URL } from '../../utils/seo';

export default function LinkPreview({ children, className, lang }) {
  const [at, setAt] = useState(null); // { href, x, y }
  const boxRef = useRef(null);

  const onClickCapture = (e) => {
    const a = e.target.closest?.('a.blog-link');
    const plainMouse = e.detail > 0 && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
    if (!a || !plainMouse || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    e.preventDefault(); // also stops <Link> from navigating
    const r = a.getClientRects()[0] || a.getBoundingClientRect(); // first line of a wrapped link
    setAt({
      href: a.getAttribute('href'),
      x: Math.min(Math.max(r.left + r.width / 2, 170), window.innerWidth - 170),
      y: Math.max(r.top, 100),
    });
  };

  useEffect(() => {
    if (!at) return undefined;
    const close = () => setAt(null);
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close);
    };
  }, [at]);

  const internal = at?.href.startsWith('/');
  const full = internal ? `${SITE_URL}${at.href}` : at?.href;
  const openClass = 'shrink-0 rounded-xs font-bold text-pink hover:underline';
  const copy = () => {
    navigator.clipboard?.writeText(full).then(() => toast.success('Link copied'), () => toast.error('Couldn’t copy'));
    setAt(null);
  };

  return (
    <div className={className} lang={lang} onClickCapture={onClickCapture}>
      {children}
      {at && (
        <div ref={boxRef} role="dialog" aria-label="Link preview" className="bp-link" style={{ left: at.x, top: at.y }}>
          <span className="max-w-[200px] truncate text-white/85">{full.replace(/^https?:\/\/(www\.)?/, '')}</span>
          {internal
            ? <Link to={at.href} onClick={() => setAt(null)} className={openClass}>Open</Link>
            : <a href={at.href} target="_blank" rel="noopener noreferrer" onClick={() => setAt(null)} className={openClass}>Open</a>}
          <button type="button" onClick={copy} className="shrink-0 rounded-xs bg-white/10 px-2 py-1 font-semibold hover:bg-white/20">Copy</button>
        </div>
      )}
    </div>
  );
}
