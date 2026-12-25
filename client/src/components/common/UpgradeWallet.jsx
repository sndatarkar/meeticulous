import { Link } from 'react-router-dom';
import { PRICES } from '../../data/plans.js';

const ring = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

export default function UpgradeWallet({ onDismiss, onNavigate, position }) {
  return (
    <div className={`w-[208px] ${position ? 'absolute left-2 z-40 max-w-[calc(100%-16px)] ' + position : 'relative mx-auto max-w-full shrink-0 pt-3 pb-2'}`}>
      <div className="relative z-0 mx-auto -mb-3 h-[68px] w-[176px] pointer-events-none select-none" aria-hidden="true">
        <div className="absolute left-2 top-0 h-[52px] w-[112px] -rotate-[7deg] rounded-sm border border-white/25 bg-maroon px-2 py-1.5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[8.5px] font-semibold tracking-tight">Meeticulous Pro</span>
            <span className="h-1.5 w-1.5 rounded-full bg-pink"></span>
          </div>
        </div>
        <div className="absolute left-5 top-3 h-[52px] w-[114px] -rotate-[2deg] rounded-sm border border-ink/10 bg-marigold px-2 py-1.5 text-ink shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[8.5px] font-semibold tracking-tight">{PRICES.proCut} on appointments</span>
            <span className="text-[8.5px] font-bold">₹0</span>
          </div>
        </div>
        <div className="absolute left-8 top-6 h-[52px] w-[114px] rotate-[3deg] rounded-sm border border-pink-200 bg-blush px-2 py-1.5 text-maroon shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[8.5px] font-semibold tracking-tight">Courses &amp; Passes</span>
            <span className="h-1.5 w-1.5 rounded-full bg-maroon"></span>
          </div>
        </div>
        <div className="absolute left-10 top-9 h-[50px] w-[112px] rotate-[6deg] rounded-sm border border-white/15 bg-ink px-2 py-1.5 text-white shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[8.5px] font-semibold tracking-tight text-blush">Pro Bundle</span>
            <span className="h-1.5 w-1.5 rounded-full bg-marigold"></span>
          </div>
        </div>
      </div>
      <div className="relative z-10 rounded-md border border-neutral-200 bg-white p-3 mt-nav-overlay">
        <div className="flex items-start justify-between gap-1.5">
          <p className="text-[13px] font-bold text-ink">Upgrade to Pro</p>
          <button type="button" onClick={onDismiss} aria-label="Dismiss upgrade offer"
            className={`grid !min-h-0 h-6 w-6 shrink-0 place-items-center rounded-full border border-neutral-200 text-muted transition hover:bg-pink-50 hover:text-maroon ${ring}`}>
            ×
          </button>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">Pro takes {PRICES.proCut} commission on appointments: you pay only the payment charge and tax. You also get courses, memberships &amp; your own domain.</p>
        <Link to="/dashboard/upgrade" onClick={onNavigate} className={`font-semibold mt-2.5 block w-full rounded-sm bg-maroon py-1.5 text-center text-[12px] text-white no-underline transition hover:bg-maroon-dark hover:text-white ${ring}`}>
          Upgrade to Pro
        </Link>
      </div>
    </div>
  );
}
