// Comments under a blog post. Signed in: post as your host or guest self. Not signed in:
// enter the code we email you, then it publishes. The code is not a login.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { postBlogComment } from '../../services/api';
import { toastError } from '../../utils/toastError';
import OtpSlots, { useOtpAnswer } from '../common/OtpSlots';

const EMPTY = { name: '', email: '', role: '', body: '', website: '', subscribe: false };
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const Field = ({ label, optional, textarea, ...input }) => {
  const Control = textarea ? 'textarea' : 'input';
  return (
    <label className="mt-field">
      <span className="mt-label">{label}{optional && <span className="text-muted"> (optional)</span>}</span>
      <span className={`mt-input ${textarea ? 'mt-input--textarea' : ''}`}><Control aria-label={label} {...input} /></span>
    </label>
  );
};

const Comment = ({ c }) => (
  <li className="rounded-lg border border-neutral-200 bg-white px-5 py-4 [overflow-wrap:anywhere]">
    <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
      <strong className="font-semibold text-ink">{c.name}</strong>
      {c.role && <span>· {c.role}</span>}
      {c.handle && (
        <Link to={`/${c.handle}`} className="inline-flex items-center rounded-full bg-blush px-2 py-0.5 text-xs font-semibold text-maroon">
          {`meeticulous.com/${c.handle}`}
        </Link>
      )}
      <time dateTime={c.created_at} className="ml-auto">{fmtDate(c.created_at)}</time>
    </div>
    <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{c.body}</p>
  </li>
);

export default function BlogComments({ slug, comments }) {
  const { user, mode } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState('write'); // write | code (visitors only)
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const answer = useOtpAnswer();
  const autoTried = useRef(''); // the last code that checked itself, so a wrong one is not sent again
  const [mine, setMine] = useState([]); // just published here, shown without a reload

  const asHost = !!user?.is_host && mode === 'hosting';
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const bind = (k) => ({ name: k, value: form[k], onChange: (e) => set(k, e.target.value) });

  const send = async (extra = {}) => {
    setBusy(true);
    setNote('');
    try {
      const { data } = await postBlogComment(slug, { ...form, ...(user ? { as: asHost ? 'host' : 'guest' } : {}), ...extra });
      if (data.otp_sent) { setOtp(''); answer.clear(); autoTried.current = ''; setStep('code'); return; }
      if (extra.otp) await answer.good();
      if (data.comment) setMine((m) => [data.comment, ...m]);
      setNote(data.message);
      setForm(EMPTY);
      setStep('write');
    } catch (err) {
      // This one call checks the code and the comment: shake only when the code was the problem.
      if (extra.otp) await answer.bad(err, err?.response?.data?.field === 'otp');
      else toastError(err, 'Could not post your comment');
    } finally { setBusy(false); }
  };
  const onSubmit = (e) => { e.preventDefault(); send(step === 'code' ? { otp } : {}); };

  useEffect(() => {
    if (step !== 'code' || otp.length !== 6 || busy || autoTried.current === otp) return;
    autoTried.current = otp;
    send({ otp });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step, busy]);

  const shown = new Set(mine.map((c) => c.id));
  const all = [...mine, ...comments.filter((c) => !shown.has(c.id))];

  return (
    <section aria-label="Comments" className="mt-9">
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
        {step === 'code' ? (
          <>
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-maroon">Check your email</h2>
              <p className="mt-1 text-sm text-muted">
                We sent a 6-digit code to <strong className="text-ink [overflow-wrap:anywhere]">{form.email}</strong>. Enter it to publish your comment.
              </p>
            </div>
            <OtpSlots value={otp} autoFocus disabled={busy} aria-label="6-digit code" answer={answer}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1">
                <button type="button" disabled={busy} onClick={() => setStep('write')} className="mt-btn mt-btn--ghost mt-btn--s">Edit</button>
                <button type="button" disabled={busy} onClick={() => send()} className="mt-btn mt-btn--ghost mt-btn--s">Send a new code</button>
              </div>
              <button type="submit" disabled={busy || otp.length !== 6} className="mt-btn">{busy ? 'Publishing…' : 'Publish comment'}</button>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-maroon">Leave a comment</h2>
              {user && (
                <p className="mt-1 text-sm text-muted">
                  Commenting as <strong className="text-ink">{user.name || 'a guest'}</strong> · {asHost ? 'Host' : 'Guest'}
                </p>
              )}
            </div>
            {!user && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" required maxLength={80} autoComplete="name" {...bind('name')} />
                <Field label="Email" type="email" required maxLength={254} autoComplete="email" {...bind('email')} />
              </div>
            )}
            {user && !user.name && <Field label="Name" required maxLength={80} autoComplete="name" {...bind('name')} />}
            {!user && <Field label="Role or profession" optional maxLength={80} {...bind('role')} />}
            <Field label="Comment" textarea required maxLength={2000} {...bind('body')} />
            {/* Bots fill every field; people never see this one. */}
            <div className="hidden"><input tabIndex={-1} autoComplete="off" aria-label="Leave empty" {...bind('website')} /></div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="mt-check min-h-[44px] basis-full !items-center sm:flex-1 sm:basis-0">
                <input type="checkbox" checked={form.subscribe} onChange={(e) => set('subscribe', e.target.checked)} />
                <span className="mt-check__box" />
                <span>Get updates about blogs and comments</span>
              </label>
              <button type="submit" disabled={busy} className="mt-btn w-full sm:w-auto">{busy ? 'Please wait…' : 'Post comment'}</button>
            </div>
          </>
        )}
        <p role="status" className="text-sm text-muted empty:hidden">{note}</p>
      </form>
      {all.length > 0 && <ul className="mt-6 space-y-3.5">{all.map((c) => <Comment key={c.id} c={c} />)}</ul>}
    </section>
  );
}
