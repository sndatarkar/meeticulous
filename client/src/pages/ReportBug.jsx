import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ImagePlus, X } from 'lucide-react';
import Seo from '../components/common/Seo';
import { ogCard } from '../config/ogImages';
import { SITE_URL } from '../utils/seo';
import { sendBugReport } from '../services/api';

/**
 * /report-a-bug — public bug report form. Anyone (signed in or not) can send
 * one; it emails the support inbox via POST /api/contact/bug with an optional
 * screenshot attached. The branded error page links here with ?from=<url> so
 * the page field arrives pre-filled.
 */

const MAX_SHOT = 2 * 1024 * 1024; // mirrors the server's multer cap
const SHOT_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

// Where the visitor came from: ?from= (error page) or a same-site referrer.
function initialPage(from) {
  if (from) return from.slice(0, 500);
  if (typeof document === 'undefined' || !document.referrer) return '';
  try {
    return new URL(document.referrer).origin === window.location.origin ? document.referrer.slice(0, 500) : '';
  } catch {
    return '';
  }
}

export default function ReportBug() {
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => ({ description: '', page_url: initialPage(params.get('from')), email: '', website: '' }));
  const [shot, setShot] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const fileRef = useRef(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const pickShot = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be picked again after removing it
    if (!file) return;
    if (!SHOT_TYPES.includes(file.type)) return setError('Screenshot must be a PNG, JPG, GIF or WebP image.');
    if (file.size > MAX_SHOT) return setError('Screenshot must be under 2 MB.');
    setError('');
    setShot(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (shot) fd.append('screenshot', shot);
    try {
      await sendBugReport(fd);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send your report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100svh-57px)] bg-cream px-5 py-14 sm:px-8 lg:py-20">
      <Seo
        title="Report a bug | Meeticulous"
        description="Something not working on Meeticulous? Tell us what happened and we will fix it."
        canonical={`${SITE_URL}/report-a-bug`}
        image={ogCard('contact')}
        robots="noindex, follow"
      />

      <div className="mx-auto w-full max-w-xl">
        <h1 className="font-display text-[40px] leading-[1.04] tracking-[-0.04em] text-maroon sm:text-[52px]">
          Found a bug? <span className="font-serif text-[1.08em] font-normal italic tracking-normal text-rose">Tell us.</span>
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-muted">
          Say what went wrong and where. A person reads every report, and if you leave your email we’ll tell you when it’s fixed.
        </p>

        <div className="mt-card mt-8">
          {sent ? (
            <div className="py-8 text-center" role="status">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blush text-maroon">
                <Check size={28} strokeWidth={2.5} aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl text-maroon">Report sent</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
                Thanks for flagging it.{form.email && <> We’ll write to <strong className="text-ink">{form.email}</strong> once it’s sorted.</>}
              </p>
              <Link to="/" className="mt-btn mt-btn--secondary mt-6">Back to home</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div className="mt-field">
                <label htmlFor="bug-description" className="mt-label">What happened?</label>
                <div className="mt-input mt-input--textarea">
                  <textarea id="bug-description" required maxLength={5000} value={form.description} onChange={set('description')}
                    placeholder="What you did, what you expected, and what happened instead." />
                </div>
              </div>

              <div className="mt-field">
                <label htmlFor="bug-page" className="mt-label">
                  Which page? <span className="font-normal text-muted">(optional)</span>
                </label>
                <div className="mt-input">
                  <input id="bug-page" type="text" inputMode="url" maxLength={500} value={form.page_url} onChange={set('page_url')}
                    placeholder="https://meeticulous.com/…" />
                </div>
              </div>

              <div className="mt-field">
                <span className="mt-label">Screenshot <span className="font-normal text-muted">(optional, up to 2 MB)</span></span>
                <input ref={fileRef} id="bug-shot" type="file" accept={SHOT_TYPES.join(',')} onChange={pickShot} className="sr-only" />
                {shot ? (
                  <div className="flex items-center justify-between gap-3 rounded-md bg-blush px-4 py-3 text-sm text-ink">
                    <span className="min-w-0 truncate">{shot.name}</span>
                    <button type="button" onClick={() => setShot(null)} className="mt-btn mt-btn--ghost mt-btn--s" aria-label="Remove screenshot">
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label htmlFor="bug-shot" className="mt-btn mt-btn--secondary self-start">
                    <ImagePlus size={20} aria-hidden="true" /> Add a screenshot
                  </label>
                )}
              </div>

              <div className="mt-field">
                <label htmlFor="bug-email" className="mt-label">
                  Your email <span className="font-normal text-muted">(optional, for a reply)</span>
                </label>
                <div className="mt-input">
                  <input id="bug-email" type="email" maxLength={254} value={form.email} onChange={set('email')}
                    placeholder="you@example.com" autoComplete="email" />
                </div>
              </div>

              {/* Honeypot: hidden from people and screen readers; bots fill it. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
                value={form.website} onChange={set('website')} className="hidden" />

              {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}

              <button type="submit" disabled={loading} className="mt-btn mt-btn--l mt-btn--block">
                {loading ? 'Sending…' : 'Send report'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
