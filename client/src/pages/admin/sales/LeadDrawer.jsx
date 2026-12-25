import { useEffect } from 'react';
import { X } from '../../../components/admin/MtIcons';
import LeadPanel from './LeadPanel';

// Right-side slide-over lead detail, as wide as the shared side panel (ui/DetailPanel). Renders the shared LeadPanel; the full-page
// route stays available via the "Open full page" link for deep-linking.
export default function LeadDrawer({ leadId, onClose, onChanged }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  if (!leadId) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Lead details" className="adm-canvas absolute right-0 top-0 h-full w-full overflow-y-auto overscroll-contain sm:w-[92vw] lg:w-[88vw] xl:w-[80vw]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b adm-border bg-[var(--adm-card)] px-4 py-2 sm:px-5">
          <a href={`/admin/sales/leads/${leadId}`} className="adm-focus py-1.5 text-[13px] font-semibold adm-t2 hover:text-maroon">Open full page</a>
          <button type="button" onClick={onClose} aria-label="Close lead details" className="adm-hoverable adm-focus adm-t2 grid h-10 w-10 place-items-center rounded-sm"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="px-4 py-4 sm:px-5">
          <LeadPanel leadId={leadId} onChanged={onChanged} onClose={onClose} variant="drawer" />
        </div>
      </div>
    </div>
  );
}
