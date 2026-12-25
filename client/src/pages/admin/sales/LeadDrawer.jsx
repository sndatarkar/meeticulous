import { useEffect } from 'react';
import { X } from '../../../components/admin/MtIcons';
import LeadPanel from './LeadPanel';

// Right-side slide-over lead detail. Renders the shared LeadPanel; the full-page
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
      <div role="dialog" aria-modal="true" aria-label="Lead details" className="absolute right-0 top-0 h-full w-full sm:w-[600px] lg:w-[940px] adm-card shadow-2xl overflow-y-auto animate-[slideIn_.15s_ease-out]">
        <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-2 adm-card border-b adm-border">
          <a href={`/admin/sales/leads/${leadId}`} className="adm-focus py-1.5 text-[13px] font-semibold adm-t2 hover:text-maroon">Open full page ↗</a>
          <button type="button" onClick={onClose} aria-label="Close lead details" className="adm-hoverable adm-focus adm-t2 grid h-10 w-10 place-items-center rounded-sm"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="p-4">
          <LeadPanel leadId={leadId} onChanged={onChanged} onClose={onClose} variant="drawer" />
        </div>
      </div>
    </div>
  );
}
