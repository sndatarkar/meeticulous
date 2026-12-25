// Grow → Refer & earn. The host's invite link, what an invite earns (the live reward
// rules) and where each one stands. Every sentence is built in referModel.js.
// Four mascots on one page is a founder exception (2026-12-25, BRAND_RULES "Mascots").
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Check, ChevronRight, Copy, Plus, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getMyKyc, getMyReferrals } from '../../services/api';
import { ErrorState, Skeleton } from '../../components/dashboard/ui';
import { useRegisterRefresh } from '../../components/dashboard/ui/refreshContext';
import { InsightBand, WhatsAppIcon, cn } from '../../components/dashboard/ui/v2';
import GrowShell, { BandGhost, CardHead, btnPrimary, btnSoft, card, ring, rowBase, tappable } from './GrowShell';
import { waShare } from './growModel';
import { MESSAGES, capSentence, headline, inviteRow, steps, subline } from './referModel';
import './refer.css';

const ART = (f) => `/brand/mascots/${f}.svg`;
const SHOWN = 5; // rows before "Show all"
const CHEER_MS = 3600;

/** Three stages, filled as far as this invite has come. The status under it says it in words. */
const Progress = ({ done }) => (
  <span aria-hidden="true" className="my-2.5 grid grid-cols-3 gap-1.5">
    {[0, 1, 2].map((i) => (
      <span key={i} className="relative h-2.5 overflow-hidden rounded-full bg-pink-100 ring-1 ring-inset ring-pink-300">
        {i < done && <span className="rf-fill absolute inset-0 rounded-full bg-maroon" style={{ '--i': i }} />}
        {i === done && <span className="rf-now absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-rose" />}
      </span>
    ))}
  </span>
);

const Invites = ({ list }) => {
  const [all, setAll] = useState(false);
  if (!list.length) {
    return (
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        <p className="mb-0 mt-1 text-[13px] text-muted lg:text-[14px]">Each person who joins fills a slot here, and you can follow them up to your reward.</p>
        <div aria-hidden="true" className="mt-4 grid grid-cols-3 gap-2.5 text-[13px] font-semibold text-maroon">
          {['First invite', 'Second', 'Third'].map((t, i) => (
            <span key={t} className={cn('flex min-h-[110px] flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-pink-300 lg:min-h-[240px]', i ? 'border-dashed' : 'bg-pink-100')}>
              {!i && <Plus className="h-5 w-5" strokeWidth={2.2} />}{t}
            </span>
          ))}
        </div>
      </div>
    );
  }
  const rows = (all ? list : list.slice(0, SHOWN)).map(inviteRow);
  return (
    <div className="mt-4 border-t border-neutral-200">
      <ul className="m-0 list-none divide-y divide-neutral-200 p-0">
        {rows.map((r) => (
          <li key={r.id} className="px-5 py-4 sm:px-6">
            <span className="flex justify-between gap-3 text-[14.5px] font-semibold text-ink"><span className="truncate">{r.title}</span><span className="tabular-nums">{r.value}</span></span>
            {r.done != null && <Progress done={r.done} />}
            <span className="block text-[13px] text-muted">{r.status}</span>
          </li>
        ))}
      </ul>
      {!all && list.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className={cn(rowBase, 'justify-center border-t border-neutral-200 text-[14px] font-semibold text-maroon')}>Show all {list.length}</button>
      )}
      <p className="mb-0 border-t border-neutral-200 px-5 py-3 text-[13px] text-muted sm:px-6">Newest first. Names stay private.</p>
    </div>
  );
};

const Messages = ({ link, onSend }) => {
  const [pick, setPick] = useState(MESSAGES[0]);
  return (
    <section aria-labelledby="rf-say" className={cn(card, 'flex flex-col')}>
      <CardHead id="rf-say" title="Not sure what to say?" sub="Pick a message. You can edit it in WhatsApp before you send it." />
      <div className="flex flex-1 flex-col px-5 pb-5 sm:px-6 sm:pb-6">
        <div role="group" aria-label="Message" className="my-4 flex flex-wrap gap-1.5">
          {MESSAGES.map((m) => (
            <button key={m.key} type="button" aria-pressed={m === pick} onClick={() => setPick(m)}
              className={cn('h-11 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors lg:h-9', ring, m === pick ? 'bg-maroon text-white' : 'bg-pink-100 text-maroon hover:bg-blush')}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex-1 rounded-lg bg-cream p-4">
          <p key={pick.key} className="rf-rise mb-0 ml-5 min-h-[128px] rounded-md rounded-br-xs bg-white px-3.5 py-3 text-[14px] text-ink">
            {pick.text} <span className="text-maroon underline [overflow-wrap:anywhere]">{link.replace(/^https?:\/\//, '')}</span>
          </p>
        </div>
        <a href={waShare(link, pick.text)} target="_blank" rel="noreferrer" onClick={onSend} className={cn(btnPrimary, tappable, 'mt-3.5 w-full')}><WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp</a>
      </div>
    </section>
  );
};

export default function GrowRefer() {
  const [data, setData] = useState(undefined); // undefined = loading, null = failed
  const [kyc, setKyc] = useState(null); // null = unknown: never nag on a failed read
  const [cheer, setCheer] = useState(''); // what Ankur says; '' = holding the link
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const load = useCallback(() => Promise.all([
    getMyReferrals().then(({ data: d }) => setData(d || {})).catch(() => setData(null)),
    getMyKyc().then(({ data: d }) => setKyc(d?.status || 'none')).catch(() => setKyc(null)),
  ]), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  const celebrate = (words, isCopy = false) => {
    clearTimeout(timer.current);
    setCheer(words); setCopied(isCopy);
    timer.current = setTimeout(() => { setCheer(''); setCopied(false); }, CHEER_MS);
  };

  if (data === undefined) {
    return (
      <GrowShell>
        <Skeleton className="h-[390px] rounded-3xl" />
        <Skeleton className="h-[300px] rounded-xl" />
      </GrowShell>
    );
  }
  if (data === null) {
    return <GrowShell><ErrorState message="Couldn't load your referrals." onRetry={load} /></GrowShell>;
  }

  const { stats = {}, referrals: list = [], rules = null } = data;
  const link = data.username ? `${window.location.origin}/?ref=${data.username}` : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); celebrate('Copied. Now send it to one person who would use it.', true); }
    catch { toast.error('Could not copy the link'); }
  };
  const share = async () => {
    try { await navigator.share({ title: 'Meeticulous', text: MESSAGES[0].text, url: link }); celebrate("They'll show below once they join."); }
    catch { /* closed the share menu */ }
  };
  const sent = () => celebrate("They'll show below once they join.");
  const verified = kyc === 'approved' || kyc === null;
  const cap = capSentence(rules);

  return (
    <GrowShell>
      <InsightBand
        mobileStack
        className={cn('[&>div>div+div]:max-lg:order-first', cheer && 'is-cheering')}
        title={headline(stats)}
        sub={subline(stats, rules)}
        actions={link ? (
          <div className="w-full max-w-[500px]">
            <div className="flex flex-col gap-2 rounded-md bg-white p-1.5 sm:flex-row sm:items-center">
              <span className="min-w-0 flex-1 truncate px-3 pt-2 text-[15px] text-ink sm:pt-0" title={link}>{link.replace(/^https?:\/\//, '')}</span>
              <button type="button" onClick={copy} className={cn(btnPrimary, 'sm:w-[132px]')}>
                {copied ? <Check className="h-4 w-4" strokeWidth={2.4} /> : <Copy className="h-4 w-4" strokeWidth={2.2} />} {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2.5 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center">
              <BandGhost href={waShare(link, MESSAGES[0].text)} onClick={sent}><WhatsAppIcon className="h-4 w-4" /> WhatsApp</BandGhost>
              {typeof navigator.share === 'function' && <BandGhost onClick={share}><Share2 className="h-4 w-4" strokeWidth={2.2} /> More ways</BandGhost>}
            </div>
          </div>
        ) : (
          <p className="mb-0 text-[14px] text-white">Pick your page link in <Link to="/dashboard/grow/page" className="font-semibold text-white underline">Your page</Link> to get an invite link.</p>
        )}
        aside={(
          <div className="relative grid h-[208px] items-end justify-items-center lg:h-[290px] lg:items-center">
            <span className="rf-hold col-start-1 row-start-1"><img src={ART('04-ankur-holding-link')} alt="" className="rf-breathe -mb-8 -mt-6 h-[220px] max-w-none lg:-my-9 lg:h-[360px]" /></span>
            <img src={ART('08-ankur-launch-celebrate')} alt="" className="rf-cheer col-start-1 row-start-1 -mb-8 -mt-6 h-[220px] max-w-none lg:-my-9 lg:h-[360px]" />
            <p role="status" className="rf-say absolute left-1/2 top-[-10px] mb-0 -ml-[115px] w-[230px] rounded-md bg-white px-3.5 py-2 text-center text-[13px] font-medium leading-snug text-ink">{cheer}</p>
          </div>
        )}
      />

      <section aria-labelledby="rf-how" className={cn(card, 'pb-5 sm:pb-6')}>
        <CardHead id="rf-how" title="How you get paid" />
        <ol className="mb-0 mt-4 grid list-none gap-3.5 p-0 px-5 sm:px-6 lg:mt-5 lg:grid-cols-3 lg:gap-5">
          {steps(rules).map((s, i) => (
            <li key={s.title} style={{ '--i': i }} className="rf-rise relative grid grid-cols-[92px_minmax(0,1fr)] items-center gap-x-3.5 lg:block lg:text-center">
              {i > 0 && <span aria-hidden="true" className="absolute left-[45px] top-[-15px] h-4 border-l-[3px] border-dotted border-rose lg:left-[-20px] lg:top-[64px] lg:h-0 lg:w-5 lg:border-l-0 lg:border-t-[3px]" />}
              <span className="grid h-[92px] place-items-center rounded-lg bg-pink-100 lg:h-[132px]"><img src={ART(s.art)} alt="" className="h-[86px] lg:h-[122px]" /></span>
              <div>
                <h3 className="mb-0 text-[15px] font-semibold text-ink lg:mt-3.5 lg:text-[15.5px]">{s.title}</h3>
                <p className="mb-0 mt-0.5 text-[13.5px] text-muted lg:mx-auto lg:max-w-[32ch]">{s.text}</p>
                {s.tags?.length > 0 && (
                  <p className="mb-0 mt-2 flex flex-wrap gap-2 lg:justify-center">{s.tags.map((t) => <span key={t} className="rounded-[8px] bg-blush px-2.5 py-1 text-[13px] font-semibold text-maroon">{t}</span>)}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className={cn('grid gap-5 lg:gap-6', link && 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]', list.length > 0 && 'lg:items-start')}>
        <section aria-labelledby="rf-list" className={cn(card, 'overflow-hidden')}>
          <CardHead id="rf-list" title="Your invites" />
          <Invites list={list} />
        </section>
        {link && <Messages link={link} onSend={sent} />}
      </div>

      {verified ? (
        <section className={cn(card, 'overflow-hidden')}>
          <Link to="/dashboard/payments/payouts" className={rowBase}>
            <Banknote className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">Rewards go to your payout balance</span>
              <span className="block text-[13px] text-muted">We can only pay a verified bank account. {cap}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
          </Link>
        </section>
      ) : (
        <section className={cn(card, 'flex flex-wrap items-center justify-between gap-3.5 p-5 sm:p-6')}>
          <div>
            <h2 className="mb-0 text-[15px] font-semibold text-ink">{kyc === 'pending' ? 'We are checking your PAN and bank' : 'Verify your PAN and bank'}</h2>
            <p className="mb-0 mt-0.5 text-[13px] text-muted">We can only pay rewards to a verified account. {cap}</p>
          </div>
          <Link to="/dashboard/kyc" className={cn(btnSoft, tappable)}>{kyc === 'pending' ? 'See status' : 'Verify now'}</Link>
        </section>
      )}
    </GrowShell>
  );
}
