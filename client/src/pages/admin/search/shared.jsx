// Shared pieces of the search console (/admin/search): who may change things, and
// the two dialogs that hide or pin a listing.
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Btn, Tabs } from '../../../components/admin/ui';
import { sessionCan } from '../../../components/admin/adminNav';
import { adminHideFromSearch, adminCreateSearchPin } from '../../../services/api';
import { toastError } from '../../../utils/toastError';

// The server checks this again on every call; here it only hides buttons that would fail.
export const canManageSearch = () => {
  try { return sessionCan(JSON.parse(localStorage.getItem('bas_admin') || 'null'), 'search.manage'); } catch { return false; }
};

export const fmtDate = (s) =>
  (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const pinLabel = (p) => `Place ${p.position} ${p.query ? `for “${p.query}”` : 'when browsing'}`;

const PAGES = [
  ['', 'Overview'], ['/queries', 'Searches'], ['/listings', 'Listings'], ['/try', 'Try a search'], ['/pins', 'Pins'], ['/hidden', 'Hidden'],
];
export const SearchTabs = ({ page = '' }) => (
  <div><Tabs label="Guest search pages" value={page} to={(k) => `/admin/search${k}`} options={PAGES} /></div>
);

export const H2 = 'text-base leading-6 font-bold adm-t1 !mb-0';

export const Empty = ({ title, children }) => (
  <div className="p-12 text-center">
    <p className="adm-t1 font-semibold mb-1">{title}</p>
    <p className="adm-t3 text-sm max-w-md mx-auto">{children}</p>
  </div>
);

export const LoadError = ({ onRetry }) => (
  <div className="adm-card rounded-md p-12 text-center" role="alert">
    <p className="adm-t1 font-semibold mb-4">This page could not load</p>
    <Btn variant="outline" size="sm" onClick={onRetry}>Try again</Btn>
  </div>
);

// Native <dialog>: focus trap, Escape and backdrop come for free.
function FormDialog({ title, note, submitLabel, danger, onClose, onSubmit, children }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }, []);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await onSubmit(); } catch (err) {
      toastError(err, 'That did not save. Please try again.');
      setBusy(false);
    }
  };
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="adm-card m-auto w-[min(92vw,460px)] rounded-3xl p-0 backdrop:bg-black/40">
      <form onSubmit={submit} className="p-6">
        <h2 className="text-lg font-bold adm-t1">{title}</h2>
        <p className="text-[13px] adm-t3 mt-1 mb-5">{note}</p>
        {children}
        <div className="mt-6 flex justify-end gap-2">
          <Btn type="button" variant="outline" onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Saving…' : submitLabel}</Btn>
        </div>
      </form>
    </dialog>
  );
}

const Field = ({ label, children }) => (
  <label className="block mb-4">
    <span className="block text-[13px] font-medium adm-t2 mb-1.5">{label}</span>
    {children}
  </label>
);

export function HideDialog({ listing, onClose, onDone }) {
  const [target, setTarget] = useState('service');
  const [reason, setReason] = useState('');
  const host = listing.host.name || listing.host.username;
  const save = async () => {
    await adminHideFromSearch({ item_type: target, item_id: target === 'host' ? listing.host.id : listing.id, reason: reason.trim() });
    toast.success('Hidden from search. Guests may still see it for up to 2 minutes.');
    onDone();
  };
  return (
    <FormDialog title="Hide from search" submitLabel="Hide from search" danger onClose={onClose} onSubmit={save}
      note="Guests will not find it in Explore or in suggestions. Its own page still works for anyone with the link.">
      <Field label="What to hide">
        <select className="fb-input w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="service">Only “{listing.title}”</option>
          <option value="host">Everything from {host}</option>
        </select>
      </Field>
      <Field label="Reason">
        <input className="fb-input w-full" value={reason} onChange={(e) => setReason(e.target.value)}
          required minLength={3} maxLength={300} placeholder="Payment test, not for guests" />
      </Field>
    </FormDialog>
  );
}

export function PinDialog({ listing, onClose, onDone }) {
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState('1');
  const [days, setDays] = useState('30');
  const save = async () => {
    await adminCreateSearchPin({ service_id: listing.id, query: query.trim(), position: Number(position), days: Number(days) });
    toast.success('Pinned. Guests will see it within 2 minutes.');
    onDone();
  };
  return (
    <FormDialog title={`Pin “${listing.title}”`} submitLabel="Pin listing" onClose={onClose} onSubmit={save}
      note="It takes this place when a guest types exactly this search, with or without a city, and it fits their filters. Guests see a “Team pick” label.">
      <Field label="For which search? Leave empty for browsing.">
        <input className="fb-input w-full" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={80} placeholder="resume" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Place">
          <select className="fb-input w-full" value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="1">1st</option><option value="2">2nd</option><option value="3">3rd</option>
          </select>
        </Field>
        <Field label="For how long">
          <select className="fb-input w-full" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option>
          </select>
        </Field>
      </div>
    </FormDialog>
  );
}
