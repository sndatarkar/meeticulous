// ErrorLayout — the single shell every branded error page uses: ErrorPage
// (every catalog code), Offline and the route crash boundary. Same design,
// different copy.
//
// Two columns on cream, one screen tall on desktop (stacked on a phone):
// left = what happened (eyebrow, title, message, optional CTA, a person to
// write to); right = e-tac-toe (ErrorGame). No header or footer (useHideChrome),
// always light, noindex/nofollow with no canonical.
import Seo from '../common/Seo';
import ErrorGame from './ErrorGame';
import { useHideChrome } from '../../context/ChromeContext';
import '../../styles/error-pages.css';

// A deep link opened fresh has nothing to go back to.
const canGoBack = () => typeof window !== 'undefined' && window.history.length > 1;

export default function ErrorLayout({ eyebrow, title, message, primaryLabel, onPrimary, seoTitle, children }) {
  useHideChrome();
  return (
    <div className="bas-error relative min-h-screen lg:h-[100dvh] lg:min-h-[620px] w-full overflow-hidden bg-cream text-ink px-5 py-8 sm:px-10 lg:px-20 lg:py-10 flex flex-col">
      <Seo title={seoTitle} robots="noindex, nofollow, noarchive" />
      <a href="/" className="relative self-start" aria-label="Meeticulous home">
        <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" className="h-7 w-auto" />
      </a>
      <div className="bas-error__card relative flex-1 min-h-0 grid items-center gap-10 py-8 lg:py-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20 max-w-6xl w-full mx-auto">
        <div className="flex flex-col items-start max-w-md">
          {eyebrow && <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{eyebrow}</p>}
          <h1 className="font-display text-[40px] sm:text-[52px] leading-[1.04] tracking-[-0.04em] text-maroon mb-4">{title}</h1>
          <p className="text-[16px] leading-relaxed text-muted mb-6">{message}</p>
          {children}
          {primaryLabel && (
            <button type="button" onClick={onPrimary} className="mt-btn mt-btn--l mb-6">{primaryLabel}</button>
          )}
          {/* Phone: no one taps a logo to leave a dead end, and this page hides the
              app's tab bar. With no CTA of its own (404), offer the way out as buttons. */}
          {!primaryLabel && (
            <div className="mb-6 flex flex-wrap gap-3 lg:hidden">
              {canGoBack() && <button type="button" onClick={() => window.history.back()} className="mt-btn mt-btn--l">Go back</button>}
              <a href="/" className={canGoBack() ? 'mt-btn mt-btn--secondary mt-btn--l' : 'mt-btn mt-btn--l'}>Home</a>
            </div>
          )}
          <p className="text-[14px] text-muted">
            Stuck for real? Write to <a href="mailto:team@meeticulous.com" className="font-semibold text-maroon underline underline-offset-4">team@meeticulous.com</a> and a person will reply, or{' '}
            <a href={`/report-a-bug?from=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`} className="font-semibold text-maroon underline underline-offset-4">report a bug</a>.
          </p>
        </div>
        <div className="ett-col mx-auto lg:mx-0">
          <div className="mb-4">
            <p className="font-display text-[30px] font-extrabold leading-none tracking-[-0.03em] text-rose">Fancy a round?</p>
            <p className="mt-2 text-[14px] text-muted">You go first. Fair warning: we don’t play fair.</p>
          </div>
          <ErrorGame />
        </div>
      </div>
    </div>
  );
}
