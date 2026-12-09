// ErrorLayout — the single visual shell every branded error / offline page uses.
//
// No header, no footer (it calls useHideChrome to drop the global chrome), one
// centred column, one primary CTA, calm fade-in, keyboard accessible. SEO is
// locked to noindex/nofollow with no canonical. The page-specific bits (title,
// copy, CTA) come in as props from the catalog via ErrorPage, so adding a new
// error never touches this file.
//
// Colour: error pages are ALWAYS light (no dark-mode variant). Forced light
// regardless of OS theme.
//
// `game` (every ErrorPage code): a two-column page on cream — copy on the left,
// e-tac-toe (ErrorGame) on the right, stacked on a phone. Without it (Offline)
// the original single centred column with the line-art illustration stays.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import Seo from '../common/Seo';
import ErrorIllustration from './ErrorIllustration';
import ErrorGame from './ErrorGame';
import { useHideChrome } from '../../context/ChromeContext';
import '../../styles/error-pages.css';

export default function ErrorLayout({
  eyebrow,
  title,
  message,
  art,
  image,
  showSearch = false,
  primaryLabel,
  onPrimary,
  seoTitle,
  game = false,
  children,
}) {
  useHideChrome();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [houseWon, setHouseWon] = useState(false);

  // Works like the /search launcher: hand the query to Explore, which does the
  // real search. Empty submit just opens Explore.
  const onSearch = (e) => {
    e.preventDefault();
    const v = q.trim();
    navigate(v ? `/explore?q=${encodeURIComponent(v)}` : '/explore');
  };

  const searchForm = showSearch && (
    <form onSubmit={onSearch} className="mb-6 w-full max-w-md">
      <div className="mt-input flex items-center gap-2 bg-white pl-4 pr-1.5 py-1.5">
        <Search size={18} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search hosts, services or help"
          aria-label="Search Meeticulous"
          className="min-w-0 flex-1 py-1.5 text-[15px] text-ink placeholder:text-muted"
        />
        <button type="submit" aria-label="Search" className="mt-btn mt-btn--s !h-11 !w-11 !p-0 shrink-0">
          <Search size={16} />
        </button>
      </div>
    </form>
  );

  if (game) {
    return (
      <div className="bas-error relative min-h-screen w-full overflow-hidden bg-cream text-ink px-5 py-8 sm:px-10 lg:px-20 lg:py-12 flex flex-col">
        <Seo title={seoTitle} robots="noindex, nofollow, noarchive" />
        {houseWon && <img className="bas-error__thread" src="/brand/ds/02-ee/mt-ee-thread-rose.svg" alt="" aria-hidden="true" />}
        <a href="/" className="relative self-start" aria-label="Meeticulous home">
          <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" className="h-7 w-auto" />
        </a>
        <div className="bas-error__card relative flex-1 grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-20 max-w-6xl w-full mx-auto">
          <div className="flex flex-col items-start">
            {eyebrow && <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{eyebrow}</p>}
            <h1 className="font-display text-[40px] sm:text-[52px] leading-[1.04] tracking-[-0.04em] text-maroon">{title}</h1>
            <p className="font-serif italic text-[36px] sm:text-[48px] leading-[1.1] text-rose mb-5">Fancy a round?</p>
            <p className="text-[16px] sm:text-[17px] leading-relaxed text-muted mb-7 max-w-lg">
              {message} While you’re here, beat us at three in a row. We play e, and we may step outside the grid once to close our loop.
            </p>
            {searchForm}
            {children}
            {primaryLabel && (
              <button type="button" onClick={onPrimary} className="mt-btn mt-btn--l">{primaryLabel}</button>
            )}
            <p className="mt-6 text-[13px] text-muted">
              Need a hand? <a href="/help" className="text-maroon underline underline-offset-2">Contact support</a>
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <ErrorGame onResult={(w) => setHouseWon(w === 'house')} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bas-error min-h-screen w-full flex items-center justify-center px-5 py-12 bg-[#F1F2F2] text-ink">
      {/* Error pages must never be indexed and carry no canonical. */}
      <Seo title={seoTitle} robots="noindex, nofollow, noarchive" />

      {/* No card box — content sits directly on the page ground. */}
      <div className="bas-error__card w-full max-w-3xl text-center px-7 py-10 sm:px-10 sm:py-12">
        {/* Line-art illustration per error category. No
            wordmark beside it. */}
        <div className="flex justify-center mb-6 text-ink">
          <ErrorIllustration art={art} image={image} />
        </div>

        {/* Explicit colour: a global `h1 { color: var(--text) }` (base-fb.css) is
            not theme-aware and would force the title dark-on-dark. */}
        <h1 className="font-heading text-2xl sm:text-[28px] font-semibold leading-snug mb-3 text-ink">
          {title}
        </h1>

        <p className="text-[15px] leading-relaxed text-gray-500 mb-8 max-w-xl mx-auto">
          {message}
        </p>

        {/* Optional slot (e.g. offline live-status line). */}
        {children}

        {/* Lost-page search — same behaviour as the /search launcher: submit hands
            the query to Explore. Only on the pages where "find what you lost"
            helps (404/410), gated by showSearch. */}
        {showSearch && (
          <form onSubmit={onSearch} className="mb-6">
            <div className="flex items-center gap-2 rounded-full border border-black/10 bg-white py-1.5 pl-4 pr-1.5 shadow-[0_4px_18px_-8px_rgba(20,20,20,0.2)] focus-within:border-maroon/60 transition-colors">
              <Search size={18} className="shrink-0 text-gray-400" aria-hidden="true" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search services by skill or topic…"
                aria-label="Search Meeticulous"
                className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-[15px] text-ink outline-none focus:outline-none focus:ring-0 focus:shadow-none focus:border-transparent placeholder:text-gray-400"
              />
              <button
                type="submit"
                aria-label="Search"
                className="flex h-11 w-11 min-h-0 shrink-0 aspect-square items-center justify-center rounded-full bg-maroon text-white transition hover:bg-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-maroon focus-visible:ring-offset-2"
              >
                <Search size={16} />
              </button>
            </div>
          </form>
        )}

        {primaryLabel && (
          <button
            type="button"
            onClick={onPrimary}
            className="inline-flex items-center justify-center w-full sm:w-auto px-7 py-3 rounded-md bg-maroon hover:bg-ink active:bg-ink text-white font-medium text-[15px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-maroon focus-visible:ring-offset-2"
          >
            {primaryLabel}
          </button>
        )}

        {/* Single quiet secondary link — support, not a competing CTA. */}
        <p className="mt-6 text-[13px] text-gray-400">
          Need a hand?{' '}
          <a
            href="/help"
            className="text-gray-500 underline underline-offset-2 hover:text-maroon focus:outline-none focus-visible:text-maroon"
          >
            Contact support
          </a>
        </p>
      </div>
    </div>
  );
}
